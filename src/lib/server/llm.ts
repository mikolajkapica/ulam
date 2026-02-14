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
    // Strip markdown fences, BOM, and all control/invisible characters
    const cleaned = text
      .replace(/```json|```/gi, "")
      // eslint-disable-next-line no-control-regex
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFEFF]/g, "")
      // Fix invalid JSON escape sequences (e.g. \p, \Y) by doubling the backslash
      .replace(/\\(?!["\\/bfnrtu])/g, "\\\\")
      .trim();
    rawJson = JSON.parse(cleaned);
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
