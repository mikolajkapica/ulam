import * as v from "valibot";
import { query, command } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import { eq, asc } from "drizzle-orm";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";

// Problems
export const getProblemsForSheet = query(v.string(), async (sheetId) => {
  const db = getDb();
  return await db
    .select()
    .from(schema.problems)
    .where(eq(schema.problems.sheetId, sheetId))
    .orderBy(asc(schema.problems.createdAt));
});

export const createProblems = command(
  v.array(
    v.object({
      id: v.string(),
      sheetId: v.string(),
      statement: v.string(),
      answer: v.optional(v.nullable(v.string())),
    }),
  ),
  async (problems) => {
    const db = getDb();
    if (problems.length === 0) return;
    await db.insert(schema.problems).values(
      problems.map((p) => ({
        id: p.id,
        sheetId: p.sheetId,
        statement: p.statement,
        state: "processing" as const,
        userSolution: null,
        agentSolution: null,
        hintSteps: null,
        createdAt: Date.now(),
      })),
    );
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

export const updateProblemAgentSolutionAndHints = command(
  v.object({
    id: v.string(),
    agentSolution: v.string(),
    hintSteps: v.string(),
  }),
  async ({ id, agentSolution, hintSteps }) => {
    const db = getDb();
    await db
      .update(schema.problems)
      .set({ agentSolution, hintSteps, state: "solved" })
      .where(eq(schema.problems.id, id));
  },
);

// Check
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
      prompt: `Compare student solution to model answer.
Problem: ${statement}
Model: ${agentSolution}
Student: ${userSolution}`,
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
