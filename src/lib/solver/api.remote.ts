import { structuredLLMCall } from "$lib/server/llm";
import * as v from "valibot";
import { getDb, schema } from "$lib/server/db";
import { eq } from "drizzle-orm";
import { env } from "$env/dynamic/private";
import { command } from "$app/server";

// Extract
const EXTRACT_PROMPT = (name: string) =>
  `Extract all exercises from "${name}".`;

export const extractProblems = command(
  v.object({
    fileData: v.string(),
    mimeType: v.string(),
    fileName: v.optional(v.string()),
  }),
  async ({ fileData, mimeType, fileName }) => {
    if (env.MOCK_AI === "true") {
      return {
        problems: [
          {
            id: `mock-${crypto.randomUUID()}`,
            statement: "What is $2+2$?",
          },
          {
            id: `mock-${crypto.randomUUID()}`,
            statement: "Solve for $x$: $x^2 - 4 = 0$",
          },
        ],
      };
    }

    const base64Data = fileData.includes(",")
      ? fileData.split(",")[1]
      : fileData;

    const validated = await structuredLLMCall({
      prompt: EXTRACT_PROMPT(fileName || "document"),
      imageData: base64Data,
      mimeType,
      schema: v.object({
        problems: v.array(
          v.object({
            id: v.string(),
            statement: v.string(),
          }),
        ),
      }),
    });

    return validated;
  },
);

// Solve
const SOLVE_PROMPT = (statement: string) => `
Provide a detailed solution and progressive hints for this problem.
Problem: ${statement}`;

export const solveProblem = command(
  v.object({
    problemId: v.string(),
    statement: v.string(),
  }),
  async ({ problemId, statement }) => {
    const db = getDb();
    if (env.MOCK_AI === "true") {
      const mockSolution = `Mock solution for: ${statement.slice(0, 50)}${statement.length > 50 ? "..." : ""}`;
      const mockHintSteps = [
        "First, consider the basic principles involved.",
        "Then, apply the relevant formulas.",
        "Finally, verify your result.",
      ];
      await db
        .update(schema.problems)
        .set({
          agentSolution: mockSolution,
          hintSteps: JSON.stringify(mockHintSteps),
          state: "solved",
        })
        .where(eq(schema.problems.id, problemId));
      return { solution: mockSolution, hintSteps: mockHintSteps };
    }

    const validated = await structuredLLMCall({
      prompt: SOLVE_PROMPT(statement),
      schema: v.object({
        solution: v.string(),
        hintSteps: v.array(v.string()),
      }),
    });

    await db
      .update(schema.problems)
      .set({
        agentSolution: validated.solution,
        hintSteps: JSON.stringify(validated.hintSteps),
        state: "solved",
      })
      .where(eq(schema.problems.id, problemId));

    return validated;
  },
);
