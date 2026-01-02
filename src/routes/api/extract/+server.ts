import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";
import * as v from "valibot";
import { ExtractRequestSchema, ExtractResponseSchema } from "./schema";

const EXTRACT_PROMPT = (name: string) =>
  `Extract all exercises from "${name}".`;

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const result = v.safeParse(ExtractRequestSchema, body);
    if (!result.success) {
      return json(
        { error: "Invalid request data", details: result.issues },
        { status: 400 },
      );
    }

    const { file } = result.output;

    if (env.MOCK_AI === "true") {
      return json({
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
      });
    }

    const base64Data = file.data.includes(",")
      ? file.data.split(",")[1]
      : file.data;

    const validated = await structuredLLMCall({
      prompt: EXTRACT_PROMPT(file.name || "document"),
      imageData: base64Data,
      mimeType: file.mimeType,
      schema: ExtractResponseSchema,
    });

    validated.problems.map((problem) => {
      problem.id = crypto.randomUUID();
    });

    return json(validated);
  } catch (error) {
    console.error("Extraction error:", error);
    return json({ error: "Failed to extract problems" }, { status: 500 });
  }
};
