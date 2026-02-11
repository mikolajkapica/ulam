import * as v from "valibot";
import { query, command } from "$app/server";
import { dbService } from "$lib/db";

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
