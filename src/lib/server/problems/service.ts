import * as v from "valibot";
import { error } from "@sveltejs/kit";
import { and, asc, desc, eq, isNull, or, sql } from "drizzle-orm";
import { PROBLEM_STATE } from "$lib/features/problems/problem-state";
import {
  SUBMISSION_MODE,
  type SubmissionMode,
} from "$lib/features/problems/submission-mode";
import { SHEET_STATE } from "$lib/features/sheets/sheet-state";
import { getDb, schema } from "$lib/server/db";
import { structuredLLMCall } from "$lib/server/llm";
import {
  processProblemSolving,
  processSheetExtraction,
} from "$lib/server/processing";
import { base64ToBytes } from "$lib/utils";

const PROBLEM_TITLE_LENGTH = 120;

type ProblemTitle = {
  id: string;
  sourceFileName: string;
  title: string;
};

type ProblemTitleGroup = {
  key: string;
  label: string;
  items: { id: string; title: string }[];
  pending: boolean;
};

function normalizeProblemTitles(
  problemRows: {
    id: string;
    sourceFileName: string;
    title: string;
  }[],
): ProblemTitle[] {
  return problemRows.map((problem) => ({
    id: problem.id,
    sourceFileName: problem.sourceFileName,
    title: problem.title.replace(/\s+/g, " ").trim(),
  }));
}

function groupProblemTitlesBySource(
  problems: ProblemTitle[],
  uploadFileNames: string[],
): ProblemTitleGroup[] {
  const groups = new Map<string, ProblemTitleGroup>();

  for (const problem of problems) {
    const key = problem.sourceFileName;
    const existing = groups.get(key);
    if (existing) {
      existing.items.push({ id: problem.id, title: problem.title });
      continue;
    }

    groups.set(key, {
      key,
      label: key,
      pending: false,
      items: [{ id: problem.id, title: problem.title }],
    });
  }

  for (const fileName of uploadFileNames) {
    if (!groups.has(fileName)) {
      groups.set(fileName, {
        key: fileName,
        label: fileName,
        pending: true,
        items: [],
      });
    }
  }

  return Array.from(groups.values());
}

const checkAnswerResponseSchema = v.object({
  verdict: v.picklist(["correct", "incorrect", "partially_correct"]),
  details: v.string(),
  confidence: v.picklist(["high", "medium", "low"]),
  evidence: v.object({
    studentEvidence: v.array(v.string()),
    missingOrWrong: v.array(v.string()),
    keyChecks: v.array(
      v.object({
        check: v.string(),
        status: v.picklist(["pass", "partial", "fail"]),
        rationale: v.string(),
      }),
    ),
  }),
});

const CHECK_ANSWER_PROMPT = (
  statement: string,
  agentSolution: string,
  userSolution: string,
  submissionMode: SubmissionMode,
) => `Grade the student's solution against the model answer.

Submission mode: ${submissionMode}

Grading rules:
- Use \`correct\` only when the final result and key reasoning are correct.
- Use \`partially_correct\` when there is meaningful progress but mistakes or missing parts.
- Use \`incorrect\` when the work does not support the correct result.
- Always provide specific, actionable feedback about what is right/wrong.
- For \`correct\`, include concrete evidence from the student's submission.
- If the submission is empty, irrelevant, or too short to justify a full solution, it must be \`incorrect\`.

Evidence rules:
- Fill \`evidence.studentEvidence\` with concrete observations from student work.
- For text mode, each \`studentEvidence\` item must include an exact quoted snippet from Student Submission.
- For draw mode, each \`studentEvidence\` item must describe a visible element in the attached image.
- Fill \`evidence.missingOrWrong\` with what is missing or wrong.
- Fill \`evidence.keyChecks\` with short checks tied to the task requirements and mark each as \`pass\`, \`partial\`, or \`fail\`.

Format your response using Markdown:
- Use **bold** for emphasis
- Use bullet points or numbered lists where appropriate
- Use code blocks for any code or algorithms
- Use LaTeX math notation with dollar signs for all mathematical expressions:
  - Use $...$ for inline math (e.g., $x^2 + y^2 = z^2$)
  - Use $$...$$ for display math (e.g., $$\\sum_{i=1}^n i = \\frac{n(n+1)}{2}$$)

Problem: ${statement}
Model: ${agentSolution}
Student: ${userSolution}`;

export async function getProblemTitlesForSheetByUserId(
  userId: string,
  sheetId: string,
) {
  const db = getDb();
  const sheet = await db
    .select({
      state: schema.sheets.state,
    })
    .from(schema.sheets)
    .where(and(eq(schema.sheets.id, sheetId), eq(schema.sheets.userId, userId)))
    .get();

  if (!sheet) {
    throw error(404, "Sheet not found");
  }

  const problemRows = await db
    .select({
      id: schema.problems.id,
      sourceFileName: schema.problems.sourceFileName,
      title: sql<string>`substr(${schema.problems.statement}, 1, ${PROBLEM_TITLE_LENGTH})`,
      createdAt: schema.problems.createdAt,
    })
    .from(schema.problems)
    .where(
      and(
        eq(schema.problems.sheetId, sheetId),
        eq(schema.problems.userId, userId),
      ),
    )
    .orderBy(asc(schema.problems.createdAt));

  const uploadRows = await db
    .select({
      fileName: schema.uploads.fileName,
    })
    .from(schema.uploads)
    .where(
      and(
        eq(schema.uploads.sheetId, sheetId),
        eq(schema.uploads.userId, userId),
      ),
    )
    .orderBy(desc(schema.uploads.createdAt));

  const problems = normalizeProblemTitles(problemRows);

  return {
    sheetState: sheet.state,
    problems,
    groups: groupProblemTitlesBySource(
      problems,
      uploadRows.map((upload) => upload.fileName),
    ),
  };
}

export async function getProblemByPathForUser(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
  problemId: string;
}) {
  const db = getDb();
  const collectionCondition =
    input.collectionPath === ""
      ? or(
          eq(schema.collections.path, input.collectionPath),
          isNull(schema.sheets.collectionId),
        )
      : eq(schema.collections.path, input.collectionPath);

  const problem = await db
    .select({
      id: schema.problems.id,
      sheetId: schema.problems.sheetId,
      sourceUploadId: schema.problems.sourceUploadId,
      sourceFileName: schema.problems.sourceFileName,
      statement: schema.problems.statement,
      state: schema.problems.state,
      errorMessage: schema.problems.errorMessage,
      userSolution: schema.problems.userSolution,
      userDrawing: schema.problems.userDrawing,
      lastInputMode: schema.problems.lastInputMode,
      drawingBoardHeight: schema.problems.drawingBoardHeight,
      agentSolution: schema.problems.agentSolution,
      hintSteps: schema.problems.hintSteps,
      createdAt: schema.problems.createdAt,
    })
    .from(schema.problems)
    .leftJoin(
      schema.sheets,
      and(
        eq(schema.problems.sheetId, schema.sheets.id),
        eq(schema.sheets.userId, input.userId),
      ),
    )
    .leftJoin(
      schema.collections,
      and(
        eq(schema.sheets.collectionId, schema.collections.id),
        eq(schema.collections.userId, input.userId),
      ),
    )
    .where(
      and(
        eq(schema.problems.id, input.problemId),
        eq(schema.problems.userId, input.userId),
        eq(schema.sheets.slug, input.sheetSlug),
        collectionCondition,
      ),
    )
    .get();

  if (!problem) {
    throw error(404, "Problem not found");
  }

  return problem;
}

export async function updateProblemUserSolutionForUser(input: {
  userId: string;
  id: string;
  userSolution: string;
}) {
  const db = getDb();
  await db
    .update(schema.problems)
    .set({ userSolution: input.userSolution })
    .where(
      and(
        eq(schema.problems.id, input.id),
        eq(schema.problems.userId, input.userId),
      ),
    );
}

export async function updateProblemUserDrawingForUser(input: {
  userId: string;
  id: string;
  userDrawing: unknown[];
}) {
  const db = getDb();
  await db
    .update(schema.problems)
    .set({ userDrawing: input.userDrawing })
    .where(
      and(
        eq(schema.problems.id, input.id),
        eq(schema.problems.userId, input.userId),
      ),
    );
}

export async function updateProblemInputModeForUser(input: {
  userId: string;
  id: string;
  inputMode: SubmissionMode;
}) {
  const db = getDb();
  await db
    .update(schema.problems)
    .set({ lastInputMode: input.inputMode })
    .where(
      and(
        eq(schema.problems.id, input.id),
        eq(schema.problems.userId, input.userId),
      ),
    );
}

export async function updateProblemDrawingBoardHeightForUser(input: {
  userId: string;
  id: string;
  drawingBoardHeight: number;
}) {
  const db = getDb();
  const normalizedHeight = Math.max(
    360,
    Math.min(900, Math.round(input.drawingBoardHeight)),
  );

  await db
    .update(schema.problems)
    .set({ drawingBoardHeight: normalizedHeight })
    .where(
      and(
        eq(schema.problems.id, input.id),
        eq(schema.problems.userId, input.userId),
      ),
    );
}

export async function extractProblemsForUser(input: {
  userId: string;
  sheetId: string;
  fileData: string;
  mimeType: string;
  fileName: string;
  processAfterUpload?: boolean;
  processCurrentUploadOnly?: boolean;
  uploads: R2Bucket;
  runInBackground: (task: Promise<void>) => Promise<void>;
}) {
  const db = getDb();
  const sheet = await db
    .select({ id: schema.sheets.id })
    .from(schema.sheets)
    .where(
      and(
        eq(schema.sheets.id, input.sheetId),
        eq(schema.sheets.userId, input.userId),
      ),
    )
    .get();

  if (!sheet) {
    throw error(404, "Sheet not found");
  }

  const uploadId = crypto.randomUUID();
  const r2Key = `sheet-${input.sheetId}/upload-${uploadId}`;

  await db
    .update(schema.sheets)
    .set({ state: SHEET_STATE.PROCESSING, errorMessage: null })
    .where(
      and(
        eq(schema.sheets.id, input.sheetId),
        eq(schema.sheets.userId, input.userId),
      ),
    );

  await input.uploads.put(r2Key, base64ToBytes(input.fileData), {
    httpMetadata: { contentType: input.mimeType },
    customMetadata: { fileName: input.fileName || "unknown" },
  });

  await db.insert(schema.uploads).values({
    id: uploadId,
    userId: input.userId,
    sheetId: input.sheetId,
    mimeType: input.mimeType,
    fileName: input.fileName,
    r2Key,
    retryCount: 0,
    createdAt: Date.now(),
  });

  const shouldProcessNow = input.processAfterUpload ?? true;
  if (shouldProcessNow) {
    const targetUploadId = input.processCurrentUploadOnly
      ? uploadId
      : undefined;
    await input.runInBackground(
      processSheetExtraction(
        input.sheetId,
        input.uploads,
        input.userId,
        targetUploadId,
        input.runInBackground,
      ),
    );
  }

  return { success: true };
}

export async function checkAnswerForUser(input: {
  userId: string;
  statement: string;
  agentSolution: string;
  userSolution: string;
  submissionMode: SubmissionMode;
  drawingImageData?: string;
}) {
  const imageForEvaluation =
    input.submissionMode === SUBMISSION_MODE.DRAW
      ? input.drawingImageData
      : undefined;

  if (input.submissionMode === SUBMISSION_MODE.DRAW && !imageForEvaluation) {
    throw error(400, "Draw mode submission requires an attached image.");
  }

  const validated = await structuredLLMCall({
    prompt: CHECK_ANSWER_PROMPT(
      input.statement,
      input.agentSolution,
      input.userSolution,
      input.submissionMode,
    ),
    temperature: 0.1,
    schema: checkAnswerResponseSchema,
    imageData: imageForEvaluation,
    mimeType: imageForEvaluation ? "image/png" : undefined,
    traceFeature: "check_answer",
    traceUserId: input.userId,
    traceMeta: {
      submissionMode: input.submissionMode,
      hasDrawing: Boolean(imageForEvaluation),
      drawingImageLength: imageForEvaluation?.length ?? 0,
      userSolutionLength: input.userSolution.length,
      statementLength: input.statement.length,
      agentSolutionLength: input.agentSolution.length,
    },
  });

  const normalizedUserSolution = input.userSolution.trim();
  const normalizedStudentEvidence = validated.evidence.studentEvidence.map(
    (item) => item.trim(),
  );
  const statementLooksComplex =
    input.statement.length >= 180 ||
    /\([a-z]\)/i.test(input.statement) ||
    /macierz|covariance|udowod|prove|derive|wywniosk|oblicz|joint distribution|rozkład łączny/i.test(
      input.statement,
    );
  const sparseTextSubmission =
    input.submissionMode === SUBMISSION_MODE.TEXT &&
    normalizedUserSolution.length <= 3 &&
    statementLooksComplex;
  const hasEvidenceForCorrect = normalizedStudentEvidence.some(
    (item) => item.length >= 4,
  );
  const hasQuotedTextEvidence =
    input.submissionMode !== SUBMISSION_MODE.TEXT
      ? true
      : normalizedStudentEvidence.some((item) => {
          const cleaned = item.replace(/[`"'*]/g, "").toLowerCase();
          return (
            cleaned.length >= 4 &&
            normalizedUserSolution.toLowerCase().includes(cleaned)
          );
        });

  const shouldOverrideToIncorrect =
    validated.verdict === "correct" &&
    (sparseTextSubmission || !hasEvidenceForCorrect || !hasQuotedTextEvidence);

  if (shouldOverrideToIncorrect) {
    return {
      ...validated,
      verdict: "incorrect" as const,
      details: [
        "**Unable to mark this as correct due to missing supporting evidence.**",
        validated.details,
      ].join("\n\n"),
      isCorrect: false,
    };
  }

  return {
    ...validated,
    isCorrect: validated.verdict === "correct",
  };
}

export async function retryProblemSolvingForUser(input: {
  userId: string;
  problemId: string;
  runInBackground: (task: Promise<void>) => Promise<void>;
}) {
  const db = getDb();
  const problem = await db
    .select({ statement: schema.problems.statement })
    .from(schema.problems)
    .where(
      and(
        eq(schema.problems.id, input.problemId),
        eq(schema.problems.userId, input.userId),
      ),
    )
    .get();

  if (!problem) {
    throw error(404, "Problem not found");
  }

  await db
    .update(schema.problems)
    .set({ state: PROBLEM_STATE.PENDING, errorMessage: null })
    .where(
      and(
        eq(schema.problems.id, input.problemId),
        eq(schema.problems.userId, input.userId),
      ),
    );

  await input.runInBackground(
    processProblemSolving(input.problemId, problem.statement, input.userId),
  );

  return { success: true };
}
