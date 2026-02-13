import * as v from "valibot";
import { query, command, getRequestEvent } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import { and, eq, asc } from "drizzle-orm";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";
import { enqueueJob } from "$lib/server/queue/producer";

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
        agentSolution: null,
        hintSteps: null,
        createdAt: Date.now(),
      })),
    );
  },
);

export const getProblemsForSheet = query(v.string(), async (sheetId) => {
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
        statement: schema.problems.statement,
        state: schema.problems.state,
        errorMessage: schema.problems.errorMessage,
        userSolution: schema.problems.userSolution,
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

export const extractProblems = command(
  v.object({
    sheetId: v.string(),
    fileData: v.string(),
    mimeType: v.string(),
    fileName: v.optional(v.string()),
  }),
  async ({ sheetId, fileData, mimeType, fileName }) => {
    const event = getRequestEvent();
    const queue = (event.platform?.env as { AI_QUEUE?: Queue } | undefined)
      ?.AI_QUEUE;
    const uploads = (event.platform?.env as { UPLOADS?: R2Bucket } | undefined)
      ?.UPLOADS;

    if (!queue) {
      throw new Error("Queue not available");
    }
    if (!uploads) {
      throw new Error("R2 bucket not available");
    }

    // Store file data in R2 (keyed by sheetId)
    await uploads.put(sheetId, fileData, {
      httpMetadata: { contentType: mimeType },
      customMetadata: { fileName: fileName || "unknown" },
    });

    // Enqueue extraction job (without file data)
    await enqueueJob(queue, {
      type: "extract",
      sheetId,
      mimeType,
      fileName,
    });

    return { success: true };
  },
);

export const solveProblem = command(
  v.object({
    problemId: v.string(),
    statement: v.string(),
  }),
  async ({ problemId, statement }) => {
    const event = getRequestEvent();
    const queue = (event.platform?.env as { AI_QUEUE?: Queue } | undefined)
      ?.AI_QUEUE;

    if (!queue) {
      throw new Error("Queue not available");
    }

    // Enqueue solve job
    await enqueueJob(queue, {
      type: "solve",
      problemId,
      statement,
    });

    return { success: true };
  },
);

const CHECK_ANSWER_PROMPT = (
  statement: string,
  agentSolution: string,
  userSolution: string,
) => `Compare student solution to model answer.Problem: ${statement}
Model: ${agentSolution}
Student: ${userSolution}`;

export const checkAnswer = command(
  v.object({
    statement: v.string(),
    agentSolution: v.string(),
    userSolution: v.string(),
  }),
  async ({ statement, agentSolution, userSolution }) => {
    if (env.MOCK_AI === "true") {
      return {
        verdict: "correct" as const,
        details:
          "Mock feedback: Your solution matches the expected logic perfectly.",
        confidence: "high" as const,
        isCorrect: true,
      };
    }

    const validated = await structuredLLMCall({
      prompt: CHECK_ANSWER_PROMPT(statement, agentSolution, userSolution),
      temperature: 0.1,
      schema: v.object({
        verdict: v.picklist(["correct", "incorrect", "partially_correct"]),
        details: v.string(),
        confidence: v.picklist(["high", "medium", "low"]),
        isCorrect: v.boolean(),
      }),
    });

    return validated;
  },
);

export const retryProblemSolving = command(
  v.object({
    problemId: v.string(),
    statement: v.string(),
  }),
  async ({ problemId, statement }) => {
    const db = getDb();
    const event = getRequestEvent();
    const queue = (event.platform?.env as { AI_QUEUE?: Queue } | undefined)
      ?.AI_QUEUE;

    if (!queue) {
      throw new Error("Queue not available");
    }

    // Reset problem state
    await db
      .update(schema.problems)
      .set({ state: "pending", errorMessage: null })
      .where(eq(schema.problems.id, problemId));

    // Enqueue solve job
    await enqueueJob(queue, {
      type: "solve",
      problemId,
      statement,
    });

    return { success: true };
  },
);
