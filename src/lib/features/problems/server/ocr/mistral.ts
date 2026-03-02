import { env } from "$env/dynamic/private";
import * as v from "valibot";

const MISTRAL_OCR_URL = "https://api.mistral.ai/v1/ocr";
const DEFAULT_MISTRAL_OCR_MODEL = "mistral-ocr-latest";

const mistralOcrImageSchema = v.object({
  id: v.string(),
  top_left_x: v.nullable(v.number()),
  top_left_y: v.nullable(v.number()),
  bottom_right_x: v.nullable(v.number()),
  bottom_right_y: v.nullable(v.number()),
  image_base64: v.optional(v.nullable(v.string())),
  image_annotation: v.optional(v.nullable(v.string())),
});

const mistralOcrPageSchema = v.object({
  index: v.number(),
  markdown: v.string(),
  images: v.array(mistralOcrImageSchema),
});

const mistralOcrResponseSchema = v.object({
  pages: v.array(mistralOcrPageSchema),
  model: v.string(),
});

export type MistralOcrResponse = v.InferOutput<typeof mistralOcrResponseSchema>;

function buildDataUrl(mimeType: string, base64Data: string) {
  return `data:${mimeType};base64,${base64Data}`;
}

function buildDocumentPayload(input: {
  mimeType: string;
  base64Data: string;
  fileName: string;
}) {
  const dataUrl = buildDataUrl(input.mimeType, input.base64Data);

  if (input.mimeType.startsWith("image/")) {
    return {
      type: "image_url" as const,
      image_url: dataUrl,
    };
  }

  return {
    type: "document_url" as const,
    document_url: dataUrl,
    document_name: input.fileName || "document",
  };
}

function requireMistralApiKey() {
  const key = env.MISTRAL_API_KEY?.trim();
  if (!key) {
    throw new Error("MISTRAL_API_KEY is required for OCR extraction.");
  }
  return key;
}

function resolveModel() {
  return env.MISTRAL_OCR_MODEL?.trim() || DEFAULT_MISTRAL_OCR_MODEL;
}

export async function runMistralOcr(input: {
  base64Data: string;
  mimeType: string;
  fileName: string;
}) {
  const apiKey = requireMistralApiKey();
  const model = resolveModel();
  const document = buildDocumentPayload({
    mimeType: input.mimeType,
    base64Data: input.base64Data,
    fileName: input.fileName,
  });

  const response = await fetch(MISTRAL_OCR_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      document,
      include_image_base64: true,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `Mistral OCR request failed (${response.status}): ${body.slice(0, 600)}`,
    );
  }

  const json = await response.json();
  const parsed = v.safeParse(mistralOcrResponseSchema, json);
  if (!parsed.success) {
    throw new Error("Mistral OCR response has invalid format.");
  }

  return parsed.output;
}
