import * as v from "valibot";
import { query, command } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import { and, eq, asc, inArray, lt } from "drizzle-orm";
import { structuredLLMCall } from "$lib/server/llm";
import {
  processSheetExtraction,
  processProblemSolving,
} from "$lib/server/processing";
import { base64ToBytes } from "$lib/utils";
import {
  createBackgroundRunner,
  getUploadsBucketOrThrow,
} from "$lib/server/context";

const ACTIVE_PROBLEM_STATES = ["pending", "solving", "processing"] as const;
const STALE_PROBLEM_TIMEOUT_MS = 30 * 60 * 1000;
const STALE_PROBLEM_ERROR_MESSAGE =
  "Problem solving timed out. Please retry.";

function isActiveProblemState(state: string) {
  return ACTIVE_PROBLEM_STATES.includes(
    state as (typeof ACTIVE_PROBLEM_STATES)[number],
  );
}

async function markStaleProblemsAsFailedForSheet(sheetId: string) {
  const db = getDb();
  const staleBefore = Date.now() - STALE_PROBLEM_TIMEOUT_MS;

  await db
    .update(schema.problems)
    .set({
      state: "failed",
      errorMessage: STALE_PROBLEM_ERROR_MESSAGE,
    })
    .where(
      and(
        eq(schema.problems.sheetId, sheetId),
        inArray(schema.problems.state, ACTIVE_PROBLEM_STATES),
        lt(schema.problems.createdAt, staleBefore),
      ),
    );
}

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
    const db = getDb();
    await db.insert(schema.problems).values(
      problems.map((p) => ({
        id: p.id,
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
  },
);

export const getProblemsForSheet = query(v.string(), async (sheetId) => {
  await markStaleProblemsAsFailedForSheet(sheetId);

  const db = getDb();
  return await db
    .select()
    .from(schema.problems)
    .where(eq(schema.problems.sheetId, sheetId))
    .orderBy(asc(schema.problems.createdAt));
});

export const getProblemByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
    problemId: v.string(),
  }),
  async ({ collectionPath, sheetSlug, problemId }) => {
    const db = getDb();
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
        drawingBoardHeight: schema.problems.drawingBoardHeight,
        agentSolution: schema.problems.agentSolution,
        hintSteps: schema.problems.hintSteps,
        createdAt: schema.problems.createdAt,
      })
      .from(schema.problems)
      .leftJoin(schema.sheets, eq(schema.problems.sheetId, schema.sheets.id))
      .leftJoin(
        schema.collections,
        eq(schema.sheets.collectionId, schema.collections.id),
      )
      .where(
        and(
          eq(schema.problems.id, problemId),
          eq(schema.sheets.slug, sheetSlug),
          eq(schema.collections.path, collectionPath),
        ),
      )
      .get();

    if (!problem) {
      throw new Error("Problem not found");
    }

    const staleBefore = Date.now() - STALE_PROBLEM_TIMEOUT_MS;
    if (
      isActiveProblemState(problem.state) &&
      problem.createdAt < staleBefore
    ) {
      await db
        .update(schema.problems)
        .set({
          state: "failed",
          errorMessage: STALE_PROBLEM_ERROR_MESSAGE,
        })
        .where(eq(schema.problems.id, problem.id));

      return {
        ...problem,
        state: "failed",
        errorMessage: problem.errorMessage ?? STALE_PROBLEM_ERROR_MESSAGE,
      };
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
    const db = getDb();
    await db
      .update(schema.problems)
      .set({ userSolution })
      .where(eq(schema.problems.id, id));
  },
);

export const updateProblemUserDrawing = command(
  v.object({
    id: v.string(),
    userDrawing: v.array(strokeSchema),
  }),
  async ({ id, userDrawing }) => {
    const db = getDb();
    await db
      .update(schema.problems)
      .set({ userDrawing })
      .where(eq(schema.problems.id, id));
  },
);

export const updateProblemDrawingBoardHeight = command(
  v.object({
    id: v.string(),
    drawingBoardHeight: v.number(),
  }),
  async ({ id, drawingBoardHeight }) => {
    const db = getDb();
    await db
      .update(schema.problems)
      .set({ drawingBoardHeight: Math.round(drawingBoardHeight) })
      .where(eq(schema.problems.id, id));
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
    const runInBackground = createBackgroundRunner();
    const uploads = getUploadsBucketOrThrow();

    const db = getDb();
    const uploadId = crypto.randomUUID();
    const r2Key = `sheet-${sheetId}/upload-${uploadId}`;

    // Keep the sheet in processing state while this file is being extracted.
    await db
      .update(schema.sheets)
      .set({ state: "processing", errorMessage: null })
      .where(eq(schema.sheets.id, sheetId));

    // Decode base64 to binary and store in R2
    await uploads.put(r2Key, base64ToBytes(fileData), {
      httpMetadata: { contentType: mimeType },
      customMetadata: { fileName: fileName || "unknown" },
    });

    // Create upload record
    await db.insert(schema.uploads).values({
      id: uploadId,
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
        processSheetExtraction(sheetId, uploads, targetUploadId),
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
  async ({ problemId, statement }) => {
    const runInBackground = createBackgroundRunner();
    await runInBackground(processProblemSolving(problemId, statement));

    return { success: true };
  },
);

const CHECK_ANSWER_PROMPT = (
  statement: string,
  agentSolution: string,
  userSolution: string,
) => `Compare the student's solution to the model answer.

Grading rules:
- Use \`correct\` only when the final result and key reasoning are correct.
- Use \`partially_correct\` when there is meaningful progress but mistakes or missing parts.
- Use \`incorrect\` when the work does not support the correct result.
- Always provide specific, actionable feedback about what is right/wrong.
- If the submission is hard to read, still provide a best-effort evaluation from visible work.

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
    drawingImageData: v.optional(v.string()),
  }),
  async ({ statement, agentSolution, userSolution, drawingImageData }) => {
    const validated = await structuredLLMCall({
      prompt: CHECK_ANSWER_PROMPT(statement, agentSolution, userSolution),
      temperature: 0.1,
      schema: v.object({
        verdict: v.picklist(["correct", "incorrect", "partially_correct"]),
        details: v.string(),
        confidence: v.picklist(["high", "medium", "low"]),
      }),
      imageData: drawingImageData,
      mimeType: drawingImageData ? "image/png" : undefined,
    });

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
  async ({ problemId, statement }) => {
    const runInBackground = createBackgroundRunner();
    const db = getDb();

    // Reset problem state
    await db
      .update(schema.problems)
      .set({ state: "pending", errorMessage: null, createdAt: Date.now() })
      .where(eq(schema.problems.id, problemId));

    await runInBackground(processProblemSolving(problemId, statement));

    return { success: true };
  },
);
