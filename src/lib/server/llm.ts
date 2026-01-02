import { env } from "$env/dynamic/private";
import OpenAI from "openai";
import * as v from "valibot";

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/";

const openai = new OpenAI({
  apiKey: env.API_KEY,
  baseURL: GEMINI_API_URL,
});

export async function callLLM({
  prompt,
  model = "gemini-2.0-flash",
  temperature = 0.2,
  imageData,
  mimeType,
}: {
  prompt: string;
  model?: string;
  temperature?: number;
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

  // Note: Gemini's json_object mode doesn't work reliably with the OpenAI SDK
  // So we always request text and parse JSON manually for better control
  const res = await openai.chat.completions.create({
    model,
    messages: [{ role: "user", content }],
    temperature,
  });

  return { text: res.choices[0].message.content || "" };
}

function schemaToPrompt(schema: unknown): string {
  if (!schema || typeof schema !== "object") return "any";
  const s = schema as Record<string, unknown> & {
    type?: string;
    entries?: Record<string, unknown>;
    item?: unknown;
    options?: unknown[];
    wrapped?: unknown;
  };

  switch (s.type) {
    case "object": {
      const entries = Object.entries(s.entries || {})
        .map(([key, value]) => `"${key}": ${schemaToPrompt(value)}`)
        .join(", ");
      return `{ ${entries} }`;
    }
    case "array":
      return `[${schemaToPrompt(s.item)}]`;
    case "picklist":
      return (s.options || [])
        .map((o: unknown) => JSON.stringify(o))
        .join(" | ");
    case "string":
    case "number":
    case "boolean":
      return s.type || "any";
    case "optional":
    case "nullable":
    case "nullish":
      return `${schemaToPrompt(s.wrapped)} (optional)`;
    default:
      return s.type || "any";
  }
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
  const jsonPrompt = `${prompt}\n\nReturn JSON matching this structure: ${schemaToPrompt(schema)}`;

  const { text } = await callLLM({
    prompt: jsonPrompt,
    model,
    temperature,
    imageData,
    mimeType,
  });

  let rawJson;

  try {
    // Strategy 1: Try direct parsing first
    rawJson = JSON.parse(text);
  } catch (_e1) {
    try {
      // Strategy 2: Remove markdown code blocks (```json ... ```)
      const cleanedText = text
        .replace(/^```json\s*/i, "") // Remove opening ```json
        .replace(/^```\s*/i, "") // Remove opening ```
        .replace(/```\s*$/i, "") // Remove closing ```
        .trim();

      rawJson = JSON.parse(cleanedText);
    } catch (_e2) {
      try {
        // Strategy 3: Extract JSON object using greedy matching
        const jsonMatch = text.match(/\{[\s\S]*\}(?=\s*(?:```)?$)/);
        if (jsonMatch) {
          rawJson = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("No JSON object found");
        }
      } catch (_e3) {
        try {
          // Strategy 4: Use a more lenient approach - find first { and last }
          const firstBrace = text.indexOf("{");
          const lastBrace = text.lastIndexOf("}");

          if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
            const jsonStr = text.substring(firstBrace, lastBrace + 1);
            rawJson = JSON.parse(jsonStr);
          } else {
            throw new Error("No valid JSON delimiters found");
          }
        } catch (_e4) {
          // All strategies failed
          throw new Error("Failed to parse AI response as JSON. Got: " + text);
        }
      }
    }
  }

  const validated = v.safeParse(schema, rawJson);
  if (!validated.success) {
    console.error("LLM validation failed:", validated.issues);
    throw new Error("Invalid data structure from AI");
  }

  return validated.output as v.InferOutput<TSchema>;
}
