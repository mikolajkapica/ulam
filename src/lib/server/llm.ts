import { env } from "$env/dynamic/private";
import { toJsonSchema } from "@valibot/to-json-schema";
import OpenAI from "openai";
import * as v from "valibot";

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/";
const DEFAULT_MODEL = "gemini-2.0-flash";
const DEFAULT_TEMPERATURE = 0.2;
const JSON_RESPONSE_MIME_TYPE = "application/json" as const;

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

type LLMTraceContext = {
  id: string;
  userId?: string;
  feature: string;
  temperature: number;
  hasImage: boolean;
  prompt: string;
  traceMeta?: LLMTraceMeta;
  requestId?: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  startTime: number;
  imageTrace?: LLMImageTrace | null;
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

function emitTrace(
  context: LLMTraceContext,
  input: {
    model: string;
    status: LLMTraceStatus;
    rawResponse?: string;
    parsedResponse?: unknown;
    errorMessage?: string;
  },
) {
  const promptText = truncateText(context.prompt, LLM_TRACE_MAX_CHARS);
  const rawResponseText = truncateText(input.rawResponse, LLM_TRACE_MAX_CHARS);
  const parsedResponseText = toTraceText(
    input.parsedResponse,
    LLM_TRACE_MAX_CHARS,
  );

  const tracePayload = {
    traceId: context.id,
    timestamp: new Date().toISOString(),
    userId: context.userId ?? null,
    feature: context.feature,
    model: input.model,
    responseMimeType: JSON_RESPONSE_MIME_TYPE,
    temperature: context.temperature,
    hasImage: context.hasImage,
    status: input.status,
    errorMessage: truncateText(input.errorMessage, LLM_TRACE_MAX_CHARS),
    traceMeta: context.traceMeta ?? null,
    requestId: context.requestId ?? null,
    promptTokens: context.promptTokens ?? null,
    completionTokens: context.completionTokens ?? null,
    totalTokens: context.totalTokens ?? null,
    latencyMs: Date.now() - context.startTime,
    imageTrace: context.imageTrace ?? null,
    prompt: promptText,
    rawResponse: rawResponseText,
    parsedResponse: parsedResponseText,
  };

  if (input.status === "success") {
    console.log("[LLM_TRACE]", tracePayload);
    return;
  }

  console.error("[LLM_TRACE]", tracePayload);
}

function buildPrompt<
  TSchema extends v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>,
>(prompt: string, schema: TSchema) {
  const wrappedSchema = v.object({ result: schema as TSchema });
  const jsonSchema = JSON.stringify(toJsonSchema(wrappedSchema));

  return {
    wrappedSchema,
    prompt: `${prompt}\n\nReturn JSON matching this schema: ${jsonSchema}`,
  };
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

function parseJsonResponse(text: string): unknown {
  const stripped = text
    .replace(/```json|```/gi, "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFEFF]/g, "")
    .trim();

  try {
    return JSON.parse(stripped);
  } catch {
    const fixed = fixBackslashesInJsonStrings(stripped);
    return JSON.parse(fixed);
  }
}

function validateSchema<
  TSchema extends v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>,
>(
  schema: TSchema,
  wrappedSchema: v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>,
  rawJson: unknown,
):
  | { success: true; result: v.InferOutput<TSchema> }
  | { success: false; issues: v.BaseIssue<unknown>[] } {
  const wrappedValidation = v.safeParse(wrappedSchema, rawJson);

  if (wrappedValidation.success) {
    return {
      success: true,
      result: (wrappedValidation.output as { result: v.InferOutput<TSchema> })
        .result,
    };
  }

  // Compatibility path: some models return the inner payload directly.
  const unwrappedValidation = v.safeParse(schema, rawJson);
  if (unwrappedValidation.success) {
    return {
      success: true,
      result: unwrappedValidation.output as v.InferOutput<TSchema>,
    };
  }

  return {
    success: false,
    issues: wrappedValidation.issues,
  };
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
  const { wrappedSchema, prompt: jsonPrompt } = buildPrompt(prompt, schema);
  const resolvedModel = model ?? DEFAULT_MODEL;
  const resolvedTemperature = temperature ?? DEFAULT_TEMPERATURE;
  const hasImage = Boolean(imageData && mimeType);
  const imageTrace = await createImageTrace(imageData, mimeType);

  let requestId: string | undefined;
  let promptTokens: number | undefined;
  let completionTokens: number | undefined;
  let totalTokens: number | undefined;
  let responseModel = resolvedModel;
  let text: string;

  const traceContext: LLMTraceContext = {
    id: traceId,
    userId: traceUserId,
    feature: traceFeature,
    temperature: resolvedTemperature,
    hasImage,
    prompt: jsonPrompt,
    traceMeta,
    startTime,
    imageTrace,
  };

  try {
    const response = await callLLM({
      prompt: jsonPrompt,
      model: resolvedModel,
      temperature: resolvedTemperature,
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
    emitTrace(
      {
        ...traceContext,
        requestId,
        promptTokens,
        completionTokens,
        totalTokens,
      },
      {
        model: responseModel,
        status: "api_error",
        errorMessage: message,
      },
    );
    throw error;
  }

  let rawJson: unknown;
  try {
    rawJson = parseJsonResponse(text);
  } catch {
    emitTrace(
      {
        ...traceContext,
        requestId,
        promptTokens,
        completionTokens,
        totalTokens,
      },
      {
        model: responseModel,
        status: "json_parse_error",
        rawResponse: text,
        errorMessage: "Failed to parse AI response as JSON",
      },
    );
    throw new Error("Failed to parse AI response as JSON. Got: " + text);
  }

  const validation = validateSchema(schema, wrappedSchema, rawJson);
  if (validation.success === false) {
    emitTrace(
      {
        ...traceContext,
        requestId,
        promptTokens,
        completionTokens,
        totalTokens,
      },
      {
        model: responseModel,
        status: "schema_validation_error",
        rawResponse: text,
        parsedResponse: rawJson,
        errorMessage: JSON.stringify(validation.issues),
      },
    );
    throw new Error("Invalid data structure from AI");
  }

  emitTrace(
    {
      ...traceContext,
      requestId,
      promptTokens,
      completionTokens,
      totalTokens,
    },
    {
      model: responseModel,
      status: "success",
      rawResponse: text,
      parsedResponse: rawJson,
    },
  );

  return validation.result;
}

async function callLLM({
  prompt,
  model = DEFAULT_MODEL,
  temperature = DEFAULT_TEMPERATURE,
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

  const res = await openai.chat.completions.create({
    model,
    messages: [{ role: "user", content }],
    temperature,
    response_format: { type: "json_object" },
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
