import * as v from "valibot";
import { command } from "$app/server";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";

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
