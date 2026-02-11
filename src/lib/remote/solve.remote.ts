import * as v from "valibot";
import { command } from "$app/server";
import { dbService } from "$lib/db";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";

const SOLVE_PROMPT = (statement: string) => `
Provide a detailed solution and progressive hints for this problem.
Problem: ${statement}`;

export const solveProblem = command(
  v.object({
    problemId: v.string(),
    statement: v.string(),
  }),
  async ({ problemId, statement }) => {
    if (env.MOCK_AI === "true") {
      const mockSolution = `Mock solution for: ${statement.slice(0, 50)}${statement.length > 50 ? "..." : ""}`;
      const mockHintSteps = [
        "First, consider the basic principles involved.",
        "Then, apply the relevant formulas.",
        "Finally, verify your result.",
      ];
      await dbService.updateProblemAgentSolutionAndHints(
        problemId,
        mockSolution,
        JSON.stringify(mockHintSteps),
      );
      return { solution: mockSolution, hintSteps: mockHintSteps };
    }

    const validated = await structuredLLMCall({
      prompt: SOLVE_PROMPT(statement),
      schema: v.object({
        solution: v.string(),
        hintSteps: v.array(v.string()),
      }),
    });

    await dbService.updateProblemAgentSolutionAndHints(
      problemId,
      validated.solution,
      JSON.stringify(validated.hintSteps),
    );

    return validated;
  },
);
