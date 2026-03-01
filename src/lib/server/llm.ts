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

type LLMTraceStatus =
  | "success"
  | "api_error"
  | "json_parse_error"
  | "schema_validation_error";

type LLMTraceMeta = Record<string, unknown>;
type LLMImageTrace = {
  mimeType: string;
  base64Length: number;
  sha256Base64: string | null;
  base64Preview: string | null;
};
const LLM_TRACE_MAX_CHARS = 24000;
const LLM_TRACE_IMAGE_PREVIEW_MAX_CHARS = 1200;

function truncateText(value: string | null | undefined, maxChars: number) {
  if (typeof value !== "string") {
    return null;
  }
  if (value.length <= maxChars) {
    return value;
  }
  const suffix = `\n\n[truncated ${value.length - maxChars} chars]`;
  return `${value.slice(0, maxChars)}${suffix}`;
}

function toTraceText(value: unknown, maxChars: number) {
  if (value == null) {
    return null;
  }
  if (typeof value === "string") {
    return truncateText(value, maxChars);
  }
  try {
    return truncateText(JSON.stringify(value), maxChars);
  } catch {
    return truncateText(String(value), maxChars);
  }
}

async function hashTextSha256(value: string) {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function createImageTrace(
  imageData?: string,
  mimeType?: string,
): Promise<LLMImageTrace | null> {
  if (!imageData || !mimeType) {
    return null;
  }

  let sha256Base64: string | null = null;
  try {
    sha256Base64 = await hashTextSha256(imageData);
  } catch {
    sha256Base64 = null;
  }

  return {
    mimeType,
    base64Length: imageData.length,
    sha256Base64,
    base64Preview: truncateText(imageData, LLM_TRACE_IMAGE_PREVIEW_MAX_CHARS),
  };
}

function logLLMTrace({
  id,
  userId,
  feature,
  model,
  responseMimeType,
  temperature,
  hasImage,
  prompt,
  rawResponse,
  parsedResponse,
  status,
  errorMessage,
  traceMeta,
  requestId,
  promptTokens,
  completionTokens,
  totalTokens,
  latencyMs,
  imageTrace,
}: {
  id: string;
  userId?: string;
  feature: string;
  model: string;
  responseMimeType: "application/json" | "text/plain";
  temperature: number;
  hasImage: boolean;
  prompt: string;
  rawResponse?: string;
  parsedResponse?: unknown;
  status: LLMTraceStatus;
  errorMessage?: string;
  traceMeta?: LLMTraceMeta;
  requestId?: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  latencyMs: number;
  imageTrace?: LLMImageTrace | null;
}) {
  const promptText = truncateText(prompt, LLM_TRACE_MAX_CHARS);
  const rawResponseText = truncateText(rawResponse, LLM_TRACE_MAX_CHARS);
  const parsedResponseText = toTraceText(parsedResponse, LLM_TRACE_MAX_CHARS);

  const tracePayload = {
    traceId: id,
    timestamp: new Date().toISOString(),
    userId: userId ?? null,
    feature,
    model,
    responseMimeType,
    temperature,
    hasImage,
    status,
    errorMessage: truncateText(errorMessage, LLM_TRACE_MAX_CHARS),
    traceMeta: traceMeta ?? null,
    requestId: requestId ?? null,
    promptTokens: promptTokens ?? null,
    completionTokens: completionTokens ?? null,
    totalTokens: totalTokens ?? null,
    latencyMs,
    imageTrace: imageTrace ?? null,
    prompt: promptText,
    rawResponse: rawResponseText,
    parsedResponse: parsedResponseText,
  };

  if (status === "success") {
    console.log("[LLM_TRACE]", tracePayload);
    return;
  }

  console.error("[LLM_TRACE]", tracePayload);
}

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
  traceFeature = "unspecified",
  traceUserId,
  traceMeta,
}: {
  prompt: string;
  schema: TSchema;
  model?: string;
  temperature?: number;
  imageData?: string;
  mimeType?: string;
  traceFeature?: string;
  traceUserId?: string;
  traceMeta?: LLMTraceMeta;
}) {
  const traceId = crypto.randomUUID();
  const startTime = Date.now();
  const wrappedSchema = v.object({ result: schema as TSchema });
  const jsonSchema = JSON.stringify(toJsonSchema(wrappedSchema));
  const jsonPrompt = `${prompt}\n\nReturn JSON matching this schema: ${jsonSchema}`;
  const responseMimeType = "application/json" as const;
  const resolvedModel = model || "gemini-2.0-flash";
  const resolvedTemperature = temperature ?? 0.2;
  const hasImage = Boolean(imageData && mimeType);
  const imageTrace = await createImageTrace(imageData, mimeType);
  let requestId: string | undefined;
  let promptTokens: number | undefined;
  let completionTokens: number | undefined;
  let totalTokens: number | undefined;
  let responseModel = resolvedModel;
  let text: string;

  try {
    const response = await callLLM({
      prompt: jsonPrompt,
      model: resolvedModel,
      temperature: resolvedTemperature,
      responseMimeType,
      imageData,
      mimeType,
    });
    text = response.text;
    requestId = response.requestId;
    responseModel = response.model ?? responseModel;
    promptTokens = response.promptTokens;
    completionTokens = response.completionTokens;
    totalTokens = response.totalTokens;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logLLMTrace({
      id: traceId,
      userId: traceUserId,
      feature: traceFeature,
      model: responseModel,
      responseMimeType,
      temperature: resolvedTemperature,
      hasImage,
      prompt: jsonPrompt,
      status: "api_error",
      errorMessage: message,
      traceMeta,
      latencyMs: Date.now() - startTime,
      imageTrace,
    });
    throw error;
  }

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
    logLLMTrace({
      id: traceId,
      userId: traceUserId,
      feature: traceFeature,
      model: responseModel,
      responseMimeType,
      temperature: resolvedTemperature,
      hasImage,
      prompt: jsonPrompt,
      rawResponse: text,
      status: "json_parse_error",
      errorMessage: "Failed to parse AI response as JSON",
      traceMeta,
      requestId,
      promptTokens,
      completionTokens,
      totalTokens,
      latencyMs: Date.now() - startTime,
      imageTrace,
    });
    throw new Error("Failed to parse AI response as JSON. Got: " + text);
  }

  const wrappedValidation = v.safeParse(wrappedSchema, rawJson);
  let result: v.InferOutput<TSchema>;

  if (wrappedValidation.success) {
    result = wrappedValidation.output.result as v.InferOutput<TSchema>;
  } else {
    // Compatibility path: some models return the inner payload directly.
    const unwrappedValidation = v.safeParse(schema, rawJson);
    if (!unwrappedValidation.success) {
      console.error("LLM validation failed:", wrappedValidation.issues);
      logLLMTrace({
        id: traceId,
        userId: traceUserId,
        feature: traceFeature,
        model: responseModel,
        responseMimeType,
        temperature: resolvedTemperature,
        hasImage,
        prompt: jsonPrompt,
        rawResponse: text,
        parsedResponse: rawJson,
        status: "schema_validation_error",
        errorMessage: JSON.stringify(wrappedValidation.issues),
        traceMeta,
        requestId,
        promptTokens,
        completionTokens,
        totalTokens,
        latencyMs: Date.now() - startTime,
        imageTrace,
      });
      throw new Error("Invalid data structure from AI");
    }

    result = unwrappedValidation.output as v.InferOutput<TSchema>;
  }

  logLLMTrace({
    id: traceId,
    userId: traceUserId,
    feature: traceFeature,
    model: responseModel,
    responseMimeType,
    temperature: resolvedTemperature,
    hasImage,
    prompt: jsonPrompt,
    rawResponse: text,
    parsedResponse: rawJson,
    status: "success",
    traceMeta,
    requestId,
    promptTokens,
    completionTokens,
    totalTokens,
    latencyMs: Date.now() - startTime,
    imageTrace,
  });

  return result;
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

  return {
    text: res.choices[0].message.content || "",
    requestId: res.id,
    model: res.model,
    promptTokens: res.usage?.prompt_tokens,
    completionTokens: res.usage?.completion_tokens,
    totalTokens: res.usage?.total_tokens,
  };
}
