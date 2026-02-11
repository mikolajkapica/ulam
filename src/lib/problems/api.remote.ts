import * as v from "valibot";
import { query, command } from "$app/server";
import { dbService } from "$lib/server/db";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";

// Problems
export const getProblemsForSheet = query(v.string(), async (sheetId) => {
  return dbService.getProblemsBySheetId(sheetId);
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
    await dbService.insertProblems(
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
    await dbService.updateProblemUserSolution(id, userSolution);
  },
);

export const updateProblemAgentSolutionAndHints = command(
  v.object({
    id: v.string(),
    agentSolution: v.string(),
    hintSteps: v.string(),
  }),
  async ({ id, agentSolution, hintSteps }) => {
    await dbService.updateProblemAgentSolutionAndHints(
      id,
      agentSolution,
      hintSteps,
    );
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
