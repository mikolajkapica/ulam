import * as v from "valibot";
import { query, command } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import { and, eq, asc, isNull, or } from "drizzle-orm";
import { structuredLLMCall } from "$lib/server/llm";
import {
  processSheetExtraction,
  processProblemSolving,
} from "$lib/server/processing";
import { base64ToBytes } from "$lib/utils";
import {
  createBackgroundRunner,
  getAuthenticatedUserIdOrThrow,
  getUploadsBucketOrThrow,
} from "$lib/server/context";

const strokePointSchema = v.object({
  x: v.number(),
  y: v.number(),
  pressure: v.number(),
});

const strokeSchema = v.object({
  id: v.string(),
  points: v.array(strokePointSchema),
  color: v.string(),
  size: v.number(),
  pathData: v.optional(v.string()),
  maxY: v.optional(v.number()),
});
const submissionModeSchema = v.picklist(["text", "draw"]);
type SubmissionMode = v.InferOutput<typeof submissionModeSchema>;

const D1_MAX_BIND_PARAMETERS = 100;
const CREATE_PROBLEMS_BIND_PARAMS_PER_ROW = 8;
const CREATE_PROBLEMS_BATCH_SIZE = Math.max(
  1,
  Math.floor(D1_MAX_BIND_PARAMETERS / CREATE_PROBLEMS_BIND_PARAMS_PER_ROW),
);

export const createProblems = command(
  v.array(
    v.object({
      id: v.string(),
      sheetId: v.string(),
      statement: v.string(),
      state: v.string(),
      answer: v.optional(v.nullable(v.string())),
    }),
  ),
  async (problems) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    for (let i = 0; i < problems.length; i += CREATE_PROBLEMS_BATCH_SIZE) {
      await db.insert(schema.problems).values(
        problems.slice(i, i + CREATE_PROBLEMS_BATCH_SIZE).map((p) => ({
          id: p.id,
          userId,
          sheetId: p.sheetId,
          statement: p.statement,
          state: p.state,
          errorMessage: null,
          userSolution: null,
          userDrawing: null,
          drawingBoardHeight: null,
          agentSolution: null,
          hintSteps: null,
          createdAt: Date.now(),
        })),
      );
    }
  },
);

export const getProblemsForSheet = query(v.string(), async (sheetId) => {
  const userId = getAuthenticatedUserIdOrThrow();
  const db = getDb();
  return await db
    .select()
    .from(schema.problems)
    .where(
      and(
        eq(schema.problems.sheetId, sheetId),
        eq(schema.problems.userId, userId),
      ),
    )
    .orderBy(asc(schema.problems.createdAt));
});

export const getProblemByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
    problemId: v.string(),
  }),
  async ({ collectionPath, sheetSlug, problemId }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    const collectionCondition =
      collectionPath === ""
        ? or(
            eq(schema.collections.path, collectionPath),
            isNull(schema.sheets.collectionId),
          )
        : eq(schema.collections.path, collectionPath);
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
          eq(schema.sheets.userId, userId),
        ),
      )
      .leftJoin(
        schema.collections,
        and(
          eq(schema.sheets.collectionId, schema.collections.id),
          eq(schema.collections.userId, userId),
        ),
      )
      .where(
        and(
          eq(schema.problems.id, problemId),
          eq(schema.problems.userId, userId),
          eq(schema.sheets.slug, sheetSlug),
          collectionCondition,
        ),
      )
      .get();

    if (!problem) {
      throw new Error("Problem not found");
    }

    return problem;
  },
);

export const updateProblemUserSolution = command(
  v.object({
    id: v.string(),
    userSolution: v.string(),
  }),
  async ({ id, userSolution }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    await db
      .update(schema.problems)
      .set({ userSolution })
      .where(
        and(eq(schema.problems.id, id), eq(schema.problems.userId, userId)),
      );
  },
);

export const updateProblemUserDrawing = command(
  v.object({
    id: v.string(),
    userDrawing: v.array(strokeSchema),
  }),
  async ({ id, userDrawing }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    await db
      .update(schema.problems)
      .set({ userDrawing })
      .where(
        and(eq(schema.problems.id, id), eq(schema.problems.userId, userId)),
      );
  },
);

export const updateProblemInputMode = command(
  v.object({
    id: v.string(),
    inputMode: submissionModeSchema,
  }),
  async ({ id, inputMode }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    await db
      .update(schema.problems)
      .set({ lastInputMode: inputMode })
      .where(
        and(eq(schema.problems.id, id), eq(schema.problems.userId, userId)),
      );
  },
);

export const updateProblemDrawingBoardHeight = command(
  v.object({
    id: v.string(),
    drawingBoardHeight: v.number(),
  }),
  async ({ id, drawingBoardHeight }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    await db
      .update(schema.problems)
      .set({ drawingBoardHeight: Math.round(drawingBoardHeight) })
      .where(
        and(eq(schema.problems.id, id), eq(schema.problems.userId, userId)),
      );
  },
);

export const extractProblems = command(
  v.object({
    sheetId: v.string(),
    fileData: v.string(),
    mimeType: v.string(),
    fileName: v.optional(v.string()),
    processAfterUpload: v.optional(v.boolean()),
    processCurrentUploadOnly: v.optional(v.boolean()),
  }),
  async ({
    sheetId,
    fileData,
    mimeType,
    fileName,
    processAfterUpload,
    processCurrentUploadOnly,
  }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const runInBackground = createBackgroundRunner();
    const uploads = getUploadsBucketOrThrow();

    const db = getDb();
    const sheet = await db
      .select({ id: schema.sheets.id })
      .from(schema.sheets)
      .where(
        and(eq(schema.sheets.id, sheetId), eq(schema.sheets.userId, userId)),
      )
      .get();

    if (!sheet) {
      throw new Error("Sheet not found");
    }

    const uploadId = crypto.randomUUID();
    const r2Key = `sheet-${sheetId}/upload-${uploadId}`;

    // Keep the sheet in processing state while this file is being extracted.
    await db
      .update(schema.sheets)
      .set({ state: "processing", errorMessage: null })
      .where(
        and(eq(schema.sheets.id, sheetId), eq(schema.sheets.userId, userId)),
      );

    // Decode base64 to binary and store in R2
    await uploads.put(r2Key, base64ToBytes(fileData), {
      httpMetadata: { contentType: mimeType },
      customMetadata: { fileName: fileName || "unknown" },
    });

    // Create upload record
    await db.insert(schema.uploads).values({
      id: uploadId,
      userId,
      sheetId,
      mimeType,
      fileName: fileName || null,
      r2Key,
      retryCount: 0,
      createdAt: Date.now(),
    });

    // Optionally defer processing until all files for this sheet are uploaded.
    const shouldProcessNow = processAfterUpload ?? true;
    if (shouldProcessNow) {
      const targetUploadId = processCurrentUploadOnly ? uploadId : undefined;
      await runInBackground(
        processSheetExtraction(
          sheetId,
          uploads,
          userId,
          targetUploadId,
          runInBackground,
        ),
      );
    }

    return { success: true };
  },
);

export const solveProblem = command(
  v.object({
    problemId: v.string(),
    statement: v.string(),
  }),
  async ({ problemId }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    const problem = await db
      .select({ statement: schema.problems.statement })
      .from(schema.problems)
      .where(
        and(
          eq(schema.problems.id, problemId),
          eq(schema.problems.userId, userId),
        ),
      )
      .get();

    if (!problem) {
      throw new Error("Problem not found");
    }

    const runInBackground = createBackgroundRunner();
    await runInBackground(
      processProblemSolving(problemId, problem.statement, userId),
    );

    return { success: true };
  },
);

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

export const checkAnswer = command(
  v.object({
    statement: v.string(),
    agentSolution: v.string(),
    userSolution: v.string(),
    submissionMode: submissionModeSchema,
    drawingImageData: v.optional(v.string()),
  }),
  async ({
    statement,
    agentSolution,
    userSolution,
    submissionMode,
    drawingImageData,
  }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const imageForEvaluation =
      submissionMode === "draw" ? drawingImageData : undefined;

    if (submissionMode === "draw" && !imageForEvaluation) {
      throw new Error("Draw mode submission requires an attached image.");
    }

    const validated = await structuredLLMCall({
      prompt: CHECK_ANSWER_PROMPT(
        statement,
        agentSolution,
        userSolution,
        submissionMode,
      ),
      temperature: 0.1,
      schema: v.object({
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
      }),
      imageData: imageForEvaluation,
      mimeType: imageForEvaluation ? "image/png" : undefined,
      traceFeature: "check_answer",
      traceUserId: userId,
      traceMeta: {
        submissionMode,
        hasDrawing: Boolean(imageForEvaluation),
        drawingImageLength: imageForEvaluation?.length ?? 0,
        userSolutionLength: userSolution.length,
        statementLength: statement.length,
        agentSolutionLength: agentSolution.length,
      },
    });

    const normalizedUserSolution = userSolution.trim();
    const normalizedStudentEvidence = validated.evidence.studentEvidence.map(
      (item) => item.trim(),
    );
    const statementLooksComplex =
      statement.length >= 180 ||
      /\([a-z]\)/i.test(statement) ||
      /macierz|covariance|udowod|prove|derive|wywniosk|oblicz|joint distribution|rozkład łączny/i.test(
        statement,
      );
    const sparseTextSubmission =
      submissionMode === "text" &&
      normalizedUserSolution.length <= 3 &&
      statementLooksComplex;
    const hasEvidenceForCorrect = normalizedStudentEvidence.some(
      (item) => item.length >= 4,
    );
    const hasQuotedTextEvidence =
      submissionMode !== "text"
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
  },
);

export const retryProblemSolving = command(
  v.object({
    problemId: v.string(),
    statement: v.string(),
  }),
  async ({ problemId }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const runInBackground = createBackgroundRunner();
    const db = getDb();
    const problem = await db
      .select({ statement: schema.problems.statement })
      .from(schema.problems)
      .where(
        and(
          eq(schema.problems.id, problemId),
          eq(schema.problems.userId, userId),
        ),
      )
      .get();

    if (!problem) {
      throw new Error("Problem not found");
    }

    // Reset problem state
    await db
      .update(schema.problems)
      .set({ state: "pending", errorMessage: null })
      .where(
        and(
          eq(schema.problems.id, problemId),
          eq(schema.problems.userId, userId),
        ),
      );

    await runInBackground(
      processProblemSolving(problemId, problem.statement, userId),
    );

    return { success: true };
  },
);
