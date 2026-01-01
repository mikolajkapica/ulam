import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";
import * as v from "valibot";
import { SolveRequestSchema, SolveResponseSchema } from "./schema";

const SOLVE_PROMPT = (statement: string) => `
Provide a detailed solution and progressive hints for this problem.
Problem: ${statement}`;

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const result = v.safeParse(SolveRequestSchema, body);
    if (!result.success) {
      return json(
        { error: "Invalid request data", details: result.issues },
        { status: 400 },
      );
    }

    const { statement } = result.output;

    if (env.MOCK_AI === "true") {
      return json({
        solution: `Mock solution for: ${statement.slice(0, 50)}${statement.length > 50 ? "..." : ""}`,
        hintSteps: [
          "First, consider the basic principles involved.",
          "Then, apply the relevant formulas.",
          "Finally, verify your result.",
        ],
      });
    }

    const validated = await structuredLLMCall({
      prompt: SOLVE_PROMPT(statement),
      schema: SolveResponseSchema,
    });

    return json(validated);
  } catch (error) {
    console.error("Solving error:", error);
    return json({ error: "Failed to solve problem" }, { status: 500 });
  }
};
