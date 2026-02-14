import { env } from "$env/dynamic/private";
import { toJsonSchema } from "@valibot/to-json-schema";
import OpenAI from "openai";
import * as v from "valibot";

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/";

const openai = new OpenAI({
  apiKey: env.API_KEY,
  baseURL: GEMINI_API_URL,
});

/**
 * Fixes invalid backslash escape sequences inside JSON string values.
 * Walks through the raw JSON text, tracking whether we're inside a string,
 * and escapes any backslash that doesn't form a valid JSON escape sequence
 * (\", \\, \/, \b, \f, \n, \r, \t, \uXXXX).
 */
function fixBackslashesInJsonStrings(raw: string): string {
  const result: string[] = [];
  let inString = false;
  let i = 0;

  while (i < raw.length) {
    const ch = raw[i];

    if (!inString) {
      if (ch === '"') inString = true;
      result.push(ch);
      i++;
    } else {
      // Inside a JSON string
      if (ch === '"') {
        // End of string
        inString = false;
        result.push(ch);
        i++;
      } else if (ch === "\\") {
        const next = raw[i + 1];
        if (
          next === '"' ||
          next === "\\" ||
          next === "/" ||
          next === "b" ||
          next === "f" ||
          next === "n" ||
          next === "r" ||
          next === "t"
        ) {
          // Check for false positives: \b, \f, \n, \r, \t followed by
          // a letter likely means LaTeX (e.g. \frac, \binom, \nabla, \right, \text)
          // Real JSON escapes like \n are followed by non-alpha or end of value.
          if (
            "bfnrt".includes(next) &&
            i + 2 < raw.length &&
            /[a-zA-Z]/.test(raw[i + 2])
          ) {
            // This is likely LaTeX like \frac, \binom — escape the backslash
            result.push("\\\\");
            i++;
          } else {
            // Valid JSON escape sequence — keep as-is
            result.push(ch, next);
            i += 2;
          }
        } else if (next === "u") {
          // Check for valid \uXXXX
          const hex = raw.substring(i + 2, i + 6);
          if (/^[0-9a-fA-F]{4}$/.test(hex)) {
            result.push(raw.substring(i, i + 6));
            i += 6;
          } else {
            // Invalid \u sequence — escape the backslash
            result.push("\\\\");
            i++;
          }
        } else {
          // Invalid escape sequence — escape the backslash
          result.push("\\\\");
          i++;
        }
      } else {
        result.push(ch);
        i++;
      }
    }
  }

  return result.join("");
}

export async function structuredLLMCall<
  TSchema extends v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>,
>({
  prompt,
  schema,
  model,
  temperature,
  imageData,
  mimeType,
}: {
  prompt: string;
  schema: TSchema;
  model?: string;
  temperature?: number;
  imageData?: string;
  mimeType?: string;
}) {
  const wrappedSchema = v.object({ result: schema as TSchema });
  const jsonSchema = JSON.stringify(toJsonSchema(wrappedSchema));
  const jsonPrompt = `${prompt}\n\nReturn JSON matching this schema: ${jsonSchema}`;

  const { text } = await callLLM({
    prompt: jsonPrompt,
    model,
    temperature,
    responseMimeType: "application/json",
    imageData,
    mimeType,
  });

  let rawJson;
  try {
    const stripped = text
      .replace(/```json|```/gi, "")
      // eslint-disable-next-line no-control-regex
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFEFF]/g, "")
      .trim();

    // Try parsing as-is first
    try {
      rawJson = JSON.parse(stripped);
    } catch {
      // If parsing fails, fix backslashes in string values (e.g. LaTeX).
      // Process the JSON string character by character, only modifying
      // content inside quoted strings: escape every backslash that isn't
      // already forming a valid JSON escape sequence.
      const fixed = fixBackslashesInJsonStrings(stripped);
      rawJson = JSON.parse(fixed);
    }
  } catch (_e) {
    throw new Error("Failed to parse AI response as JSON. Got: " + text);
  }

  const validated = v.safeParse(wrappedSchema, rawJson);
  if (!validated.success) {
    console.error("LLM validation failed:", validated.issues);
    throw new Error("Invalid data structure from AI");
  }

  return validated.output.result as v.InferOutput<TSchema>;
}

async function callLLM({
  prompt,
  model = "gemini-2.0-flash",
  temperature = 0.2,
  responseMimeType = "text/plain",
  imageData,
  mimeType,
}: {
  prompt: string;
  model?: string;
  temperature?: number;
  responseMimeType?: "application/json" | "text/plain";
  imageData?: string;
  mimeType?: string;
}) {
  const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
    { type: "text", text: prompt },
  ];

  if (imageData && mimeType) {
    content.push({
      type: "image_url",
      image_url: { url: `data:${mimeType};base64,${imageData}` },
    });
  }

  const res = await openai.chat.completions.create({
    model,
    messages: [{ role: "user", content }],
    temperature,
    response_format:
      responseMimeType === "application/json"
        ? { type: "json_object" }
        : undefined,
  });

  return { text: res.choices[0].message.content || "" };
}
