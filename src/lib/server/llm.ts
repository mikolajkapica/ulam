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
    responseMimeType: "application/json",
    imageData,
    mimeType,
  });

  let rawJson;
  try {
    rawJson = JSON.parse(text.replace(/```json|```/gi, "").trim());
  } catch (_e) {
    throw new Error("Failed to parse AI response as JSON. Got: " + text);
  }

  const validated = v.safeParse(schema, rawJson);
  if (!validated.success) {
    console.error("LLM validation failed:", validated.issues);
    throw new Error("Invalid data structure from AI");
  }

  return validated.output as v.InferOutput<TSchema>;
}
