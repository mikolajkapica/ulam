import { error } from "@sveltejs/kit";
import { and, eq } from "drizzle-orm";
import {
  PROBLEM_STATE,
  SHEET_STATE,
  SUBMISSION_MODE,
  type SubmissionMode,
} from "$lib/domain";
import { getDb, schema, type AppDbExecutor } from "$lib/server/db";
import { structuredLLMCall } from "$lib/server/llm";
import { processSheetExtraction } from "$lib/features/problems/server/processing";
import { processProblemSolvingForUser } from "$lib/features/problems/server/processing";
import { base64ToBytes } from "$lib/utils/base64";
import {
  checkAnswerResponseSchema,
  type CheckAnswerResponse,
} from "$lib/features/problems/server/contracts";
import { buildCheckAnswerPrompt } from "$lib/features/problems/server/prompts";
import { shouldOverrideCorrectVerdict } from "$lib/features/problems/server/grading-policy";
import { sanitizePersistedDrawing } from "$lib/features/problems/shared/drawing-payload";

async function updateProblemForUser(input: {
  userId: string;
  id: string;
  patch: Partial<
    Pick<
      typeof schema.problems.$inferInsert,
      "userSolution" | "userDrawing" | "lastInputMode" | "drawingBoardHeight"
    >
  >;
}, db: AppDbExecutor = getDb()) {
  const existingProblem = await db
    .select({ id: schema.problems.id })
    .from(schema.problems)
    .where(
      and(
        eq(schema.problems.id, input.id),
        eq(schema.problems.userId, input.userId),
      ),
    )
    .get();

  if (!existingProblem) {
    throw new Error(
      `[replicache] Cannot update missing problem ${input.id} for user ${input.userId}`,
    );
  }

  await db
    .update(schema.problems)
    .set(input.patch)
    .where(
      and(
        eq(schema.problems.id, input.id),
        eq(schema.problems.userId, input.userId),
      ),
    );
}

async function assertSheetOwned(input: { userId: string; sheetId: string }) {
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
}

async function assertUploadOwned(input: {
  userId: string;
  sheetId: string;
  uploadId: string;
}) {
  const db = getDb();
  const upload = await db
    .select({ id: schema.uploads.id })
    .from(schema.uploads)
    .where(
      and(
        eq(schema.uploads.id, input.uploadId),
        eq(schema.uploads.userId, input.userId),
        eq(schema.uploads.sheetId, input.sheetId),
      ),
    )
    .get();

  if (!upload) {
    throw error(404, "Upload not found");
  }
}

async function assertProblemOwned(input: {
  userId: string;
  problemId: string;
}) {
  const db = getDb();
  const problem = await db
    .select({
      id: schema.problems.id,
      state: schema.problems.state,
      statement: schema.problems.statement,
    })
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

  return problem;
}

async function saveUploadObject(input: {
  uploads: R2Bucket;
  r2Key: string;
  fileData: string;
  mimeType: string;
  fileName: string;
}) {
  await input.uploads.put(input.r2Key, base64ToBytes(input.fileData), {
    httpMetadata: { contentType: input.mimeType },
    customMetadata: { fileName: input.fileName || "unknown" },
  });
}

async function insertUploadRecord(input: {
  uploadId: string;
  userId: string;
  sheetId: string;
  mimeType: string;
  fileName: string;
  r2Key: string;
}) {
  const db = getDb();
  await db.insert(schema.uploads).values({
    id: input.uploadId,
    userId: input.userId,
    sheetId: input.sheetId,
    mimeType: input.mimeType,
    fileName: input.fileName,
    r2Key: input.r2Key,
    retryCount: 0,
    createdAt: Date.now(),
  });
}

async function setSheetProcessingState(input: { userId: string; sheetId: string }) {
  const db = getDb();
  await db
    .update(schema.sheets)
    .set({ state: SHEET_STATE.PROCESSING, errorMessage: null })
    .where(
      and(
        eq(schema.sheets.id, input.sheetId),
        eq(schema.sheets.userId, input.userId),
      ),
    );
}

export async function updateProblemUserSolutionForUser(input: {
  userId: string;
  id: string;
  userSolution: string;
}, db: AppDbExecutor = getDb()) {
  await updateProblemForUser({
    userId: input.userId,
    id: input.id,
    patch: { userSolution: input.userSolution },
  }, db);
}

export async function updateProblemUserDrawingForUser(input: {
  userId: string;
  id: string;
  userDrawing: unknown[];
}, db: AppDbExecutor = getDb()) {
  await updateProblemForUser({
    userId: input.userId,
    id: input.id,
    patch: { userDrawing: sanitizePersistedDrawing(input.userDrawing) },
  }, db);
}

export async function updateProblemInputModeForUser(input: {
  userId: string;
  id: string;
  inputMode: SubmissionMode;
}, db: AppDbExecutor = getDb()) {
  await updateProblemForUser({
    userId: input.userId,
    id: input.id,
    patch: { lastInputMode: input.inputMode },
  }, db);
}

export async function updateProblemDrawingBoardHeightForUser(input: {
  userId: string;
  id: string;
  drawingBoardHeight: number;
}, db: AppDbExecutor = getDb()) {
  const normalizedHeight = Math.max(
    360,
    Math.min(900, Math.round(input.drawingBoardHeight)),
  );

  await updateProblemForUser({
    userId: input.userId,
    id: input.id,
    patch: { drawingBoardHeight: normalizedHeight },
  }, db);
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
}) {
  await assertSheetOwned({ userId: input.userId, sheetId: input.sheetId });

  const uploadId = crypto.randomUUID();
  const r2Key = `sheet-${input.sheetId}/upload-${uploadId}`;

  await saveUploadObject({
    uploads: input.uploads,
    r2Key,
    fileData: input.fileData,
    mimeType: input.mimeType,
    fileName: input.fileName,
  });

  await insertUploadRecord({
    uploadId,
    userId: input.userId,
    sheetId: input.sheetId,
    mimeType: input.mimeType,
    fileName: input.fileName,
    r2Key,
  });

  await setSheetProcessingState({ userId: input.userId, sheetId: input.sheetId });

  const shouldProcessNow = input.processAfterUpload ?? true;
  if (shouldProcessNow) {
    const targetUploadId = input.processCurrentUploadOnly
      ? uploadId
      : undefined;
    await processSheetExtraction(
      input.sheetId,
      input.uploads,
      input.userId,
      targetUploadId,
      undefined,
      false,
    );
  }

  return { success: true };
}

export async function retryUploadExtractionForUser(input: {
  userId: string;
  sheetId: string;
  uploadId: string;
  uploads: R2Bucket;
}) {
  await assertSheetOwned({ userId: input.userId, sheetId: input.sheetId });
  await assertUploadOwned({
    userId: input.userId,
    sheetId: input.sheetId,
    uploadId: input.uploadId,
  });

  await setSheetProcessingState({ userId: input.userId, sheetId: input.sheetId });

  await processSheetExtraction(
    input.sheetId,
    input.uploads,
    input.userId,
    input.uploadId,
    undefined,
    false,
  );

  return { success: true };
}

export async function retryProblemResponseForUser(input: {
  userId: string;
  problemId: string;
}) {
  const problem = await assertProblemOwned({
    userId: input.userId,
    problemId: input.problemId,
  });

  if (problem.state !== PROBLEM_STATE.FAILED) {
    throw error(409, "Only failed problems can be retried.");
  }

  const db = getDb();
  await db
    .update(schema.problems)
    .set({
      state: PROBLEM_STATE.PENDING,
      errorMessage: null,
    })
    .where(
      and(
        eq(schema.problems.id, input.problemId),
        eq(schema.problems.userId, input.userId),
      ),
    );

  await processProblemSolvingForUser({
    userId: input.userId,
    problemId: input.problemId,
    statement: problem.statement,
  });

  return { success: true };
}

export async function startProblemResponseForUser(input: {
  userId: string;
  problemId: string;
}) {
  const problem = await assertProblemOwned({
    userId: input.userId,
    problemId: input.problemId,
  });

  if (problem.state === PROBLEM_STATE.SOLVED) {
    return { success: true };
  }

  if (problem.state === PROBLEM_STATE.SOLVING) {
    return { success: true };
  }

  if (problem.state !== PROBLEM_STATE.PENDING) {
    throw error(409, "Problem cannot be started in its current state.");
  }

  await processProblemSolvingForUser({
    userId: input.userId,
    problemId: input.problemId,
    statement: problem.statement,
  });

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
    prompt: buildCheckAnswerPrompt(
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

  if (
    shouldOverrideCorrectVerdict({
      statement: input.statement,
      userSolution: input.userSolution,
      submissionMode: input.submissionMode,
      response: validated as CheckAnswerResponse,
    })
  ) {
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
