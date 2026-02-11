import * as v from "valibot";
import { command } from "$app/server";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";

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
