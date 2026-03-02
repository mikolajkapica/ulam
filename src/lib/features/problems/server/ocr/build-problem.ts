import type { ProblemStatementStructure } from "$lib/server/db/schema/learning";

type PersistedOcrImage = ProblemStatementStructure["images"][number];

function normalizeText(value: string) {
  const withNormalizedNewlines = value.replace(/\r\n?/g, "\n");
  const decodedEntities = decodeHtmlEntitiesDeep(withNormalizedNewlines);
  const cleanedArtifacts = decodedEntities
    .replace(/\bamp;(?=[\s,.;:!?)}\]])/g, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n");

  return cleanedArtifacts.trim();
}

function decodeHtmlEntity(entity: string) {
  switch (entity) {
    case "&amp;":
      return "&";
    case "&lt;":
      return "<";
    case "&gt;":
      return ">";
    case "&quot;":
      return '"';
    case "&#39;":
      return "'";
    case "&nbsp;":
      return " ";
    default:
      return entity;
  }
}

function decodeHtmlEntitiesDeep(value: string) {
  let output = value;

  for (let i = 0; i < 3; i += 1) {
    const next = output.replace(
      /&(amp|lt|gt|quot|nbsp|#39);/g,
      (match) => decodeHtmlEntity(match),
    );
    if (next === output) {
      return next;
    }
    output = next;
  }

  return output;
}

function normalizeInlineImageRef(rawRef: string) {
  return rawRef
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/^\.\//, "");
}

function resolveInlineImage(input: {
  rawRef: string;
  images: PersistedOcrImage[];
}) {
  const normalizedRef = normalizeInlineImageRef(input.rawRef);

  const byExact = input.images.find(
    (image) => image.ocrId === normalizedRef || image.id === normalizedRef,
  );
  if (byExact) {
    return byExact;
  }

  return (
    input.images.find((image) =>
      image.ocrId.toLowerCase().endsWith(normalizedRef.toLowerCase()),
    ) ?? null
  );
}

function rewriteInlineImageRefs(input: {
  markdown: string;
  images: PersistedOcrImage[];
  problemId: string;
}) {
  const usedImageIds = new Set<string>();
  let rewritten = input.markdown;

  rewritten = rewritten.replace(
    /!\[([^\]]*)\]\(([^)]+)\)/g,
    (full, alt: string, rawUrl: string) => {
      const image = resolveInlineImage({
        rawRef: rawUrl,
        images: input.images,
      });
      if (!image) {
        return full;
      }

      usedImageIds.add(image.id);
      return `![${alt}](/raw/problem-image/${input.problemId}/${encodeURIComponent(image.id)})`;
    },
  );

  rewritten = rewritten.replace(
    /<img\b([^>]*?)\bsrc=(["'])([^"']+)\2([^>]*?)>/gi,
    (full, beforeSrc: string, quote: string, rawUrl: string, afterSrc: string) => {
      const image = resolveInlineImage({
        rawRef: rawUrl,
        images: input.images,
      });
      if (!image) {
        return full;
      }

      usedImageIds.add(image.id);
      return `<img${beforeSrc}src=${quote}/raw/problem-image/${input.problemId}/${encodeURIComponent(image.id)}${quote}${afterSrc}>`;
    },
  );

  return {
    statement: normalizeText(rewritten),
    usedImageIds,
  };
}

function deriveExerciseKey(
  explicitExerciseKey: string | null | undefined,
  statement: string,
  fallbackIndex: number,
) {
  const explicit = explicitExerciseKey?.trim();
  if (explicit) {
    return explicit;
  }

  const firstLine = statement
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0);

  if (firstLine) {
    return firstLine.slice(0, 80);
  }

  return `Problem ${fallbackIndex + 1}`;
}

export function buildProblemFromSplitResult(input: {
  problemId: string;
  uploadId: string;
  sourceMimeType: string;
  ocrModel: string | null;
  canonicalRawText: string;
  splitStatement: string;
  splitExerciseKey?: string | null;
  images: PersistedOcrImage[];
  warnings: string[];
  orderIndex: number;
}) {
  const rewritten = rewriteInlineImageRefs({
    markdown: input.splitStatement,
    images: input.images,
    problemId: input.problemId,
  });

  const statementSections = [rewritten.statement];
  const exerciseKey = deriveExerciseKey(
    input.splitExerciseKey,
    rewritten.statement,
    input.orderIndex,
  );

  const associatedImages =
    rewritten.usedImageIds.size > 0
      ? input.images.filter((image) => rewritten.usedImageIds.has(image.id))
      : [];

  const statementStructure: ProblemStatementStructure = {
    ocrProvider: "mistral",
    ocrModel: input.ocrModel,
    rawText: input.canonicalRawText,
    images: associatedImages,
    sourceUploadId: input.uploadId,
    sourceMimeType: input.sourceMimeType,
    warnings: [...input.warnings],
  };

  return {
    exerciseKey,
    orderIndex: input.orderIndex,
    statement: statementSections.join("\n\n").trim(),
    statementStructure,
  };
}
