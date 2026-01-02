import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";
import * as v from "valibot";
import { CheckRequestSchema, CheckResponseSchema } from "./schema";

export const POST: RequestHandler = async ({ request }) => {
  const body = await request.json();
  const result = v.safeParse(CheckRequestSchema, body);
  if (!result.success) {
    return json(
      { error: "Invalid request data", details: result.issues },
      { status: 400 },
    );
  }
  const { statement, agentSolution: solution, userSolution } = result.output;

  if (env.MOCK_AI === "true") {
    return json({
      verdict: "correct",
      details:
        "Mock feedback: Your solution matches the expected logic perfectly.",
      isCorrect: true,
      confidence: "high",
    });
  }

  try {
    const validated = await structuredLLMCall({
      prompt: `Compare student solution to model answer.
Problem: ${statement}
Model: ${solution}
Student: ${userSolution}`,
      temperature: 0.1,
      schema: CheckResponseSchema,
    });

    return json(validated);
  } catch (e) {
    return json(
      { error: e instanceof Error ? e.message : "Failed to check solution" },
      { status: 500 },
    );
  }
};
