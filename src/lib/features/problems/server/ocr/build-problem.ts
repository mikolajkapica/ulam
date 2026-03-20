import type { ProblemStatementStructure } from "$lib/server/db/schema/learning";

type PersistedOcrImage = ProblemStatementStructure["images"][number];

const WRAP_REPAIR_MAX_LENGTH = 50_000;

function isStructuralLine(line: string) {
  const trimmed = line.trim();
  if (!trimmed) {
    return false;
  }

  return (
    /^#{1,6}\s/.test(trimmed) ||
    /^[-*+]\s/.test(trimmed) ||
    /^\d+\.\s/.test(trimmed) ||
    /^>\s?/.test(trimmed) ||
    /^```/.test(trimmed) ||
    /^\$\$/.test(trimmed) ||
    /^!\[[^\]]*]\([^)]+\)/.test(trimmed) ||
    /^<img\b/i.test(trimmed) ||
    /^\|.*\|$/.test(trimmed) ||
    /^\\begin\{/.test(trimmed) ||
    /^\\end\{/.test(trimmed) ||
    /^\(?[a-z]\)\s*/i.test(trimmed) ||
    /^[a-z]\.\s*/i.test(trimmed)
  );
}

function shouldMergeLines(previous: string, current: string) {
  const prev = previous.trim();
  const next = current.trim();
  if (!prev || !next) {
    return false;
  }

  if (isStructuralLine(prev) || isStructuralLine(next)) {
    return false;
  }

  if (/^[,.;:!?]+$/.test(next)) {
    return true;
  }

  if (/[,;:]$/.test(prev)) {
    return true;
  }

  if (/[.!?]$/.test(prev)) {
    return false;
  }

  return true;
}

function shouldMergeAcrossBlank(previous: string, current: string) {
  const prev = previous.trim();
  const next = current.trim();
  if (!shouldMergeLines(prev, next)) {
    return false;
  }

  if (/[,;:]$/.test(prev)) {
    return true;
  }

  return /^[a-z0-9([$\\]/.test(next);
}

function collapseBrokenWraps(value: string) {
  const output: string[] = [];
  let pendingBlankCount = 0;

  for (const rawLine of value.split("\n")) {
    const line = rawLine.replace(/[ \t]+$/, "");
    const trimmed = line.trim();

    if (!trimmed) {
      pendingBlankCount += 1;
      continue;
    }

    const previous = output.length > 0 ? output[output.length - 1] : "";
    if (pendingBlankCount > 0) {
      if (previous && previous !== "" && shouldMergeAcrossBlank(previous, trimmed)) {
        output[output.length - 1] = /^[,.;:!?]+$/.test(trimmed)
          ? `${previous.replace(/\s+$/, "")}${trimmed}`
          : `${previous.replace(/\s+$/, "")} ${trimmed}`;
        pendingBlankCount = 0;
        continue;
      }

      if (output.length > 0 && output[output.length - 1] !== "") {
        output.push("");
      }
      pendingBlankCount = 0;
    }

    const latest = output.length > 0 ? output[output.length - 1] : "";
    if (latest && latest !== "" && shouldMergeLines(latest, trimmed)) {
      output[output.length - 1] = /^[,.;:!?]+$/.test(trimmed)
        ? `${latest.replace(/\s+$/, "")}${trimmed}`
        : `${latest.replace(/\s+$/, "")} ${trimmed}`;
      continue;
    }

    output.push(line);
  }

  return output.join("\n").replace(/\n{3,}/g, "\n\n");
}

function normalizeText(value: string) {
  const withNormalizedNewlines = value.replace(/\r\n?/g, "\n");
  const decodedEntities = decodeHtmlEntitiesDeep(withNormalizedNewlines);
  const cleanedArtifacts = decodedEntities
    .replace(/\bamp;(?=[\s,.;:!?)}\]])/g, "")
    .replace(/[ \t]+$/gm, "");

  if (cleanedArtifacts.length > WRAP_REPAIR_MAX_LENGTH) {
    return cleanedArtifacts.replace(/\n{3,}/g, "\n\n").trim();
  }

  const repairedWraps = collapseBrokenWraps(cleanedArtifacts);

  return repairedWraps.trim();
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
  splitStructured?: {
    sharedIntro: string | null;
    sharedOutro: string | null;
    subparts: Array<{
      label: string;
      statement: string;
    }>;
  };
  images: PersistedOcrImage[];
  warnings: string[];
  orderIndex: number;
}) {
  const rewrittenStatement = rewriteInlineImageRefs({
    markdown: input.splitStatement,
    images: input.images,
    problemId: input.problemId,
  });
  const rewrittenSharedIntro = input.splitStructured?.sharedIntro
    ? rewriteInlineImageRefs({
        markdown: input.splitStructured.sharedIntro,
        images: input.images,
        problemId: input.problemId,
      })
    : null;
  const rewrittenSharedOutro = input.splitStructured?.sharedOutro
    ? rewriteInlineImageRefs({
        markdown: input.splitStructured.sharedOutro,
        images: input.images,
        problemId: input.problemId,
      })
    : null;

  const rewrittenSubparts = (input.splitStructured?.subparts ?? []).map((subpart) => {
    const rewrittenSubpart = rewriteInlineImageRefs({
      markdown: subpart.statement,
      images: input.images,
      problemId: input.problemId,
    });

    return {
      label: subpart.label,
      statement: rewrittenSubpart.statement,
      usedImageIds: rewrittenSubpart.usedImageIds,
    };
  });

  const statementSections = [rewrittenStatement.statement];
  const exerciseKey = deriveExerciseKey(
    input.splitExerciseKey,
    rewrittenStatement.statement,
    input.orderIndex,
  );

  const allUsedImageIds = new Set<string>(rewrittenStatement.usedImageIds);
  if (rewrittenSharedIntro) {
    for (const imageId of rewrittenSharedIntro.usedImageIds) {
      allUsedImageIds.add(imageId);
    }
  }
  if (rewrittenSharedOutro) {
    for (const imageId of rewrittenSharedOutro.usedImageIds) {
      allUsedImageIds.add(imageId);
    }
  }
  for (const subpart of rewrittenSubparts) {
    for (const imageId of subpart.usedImageIds) {
      allUsedImageIds.add(imageId);
    }
  }

  const associatedImages =
    allUsedImageIds.size > 0
      ? input.images.filter((image) => allUsedImageIds.has(image.id))
      : [];

  const statementStructure: ProblemStatementStructure = {
    ocrProvider: "mistral",
    ocrModel: input.ocrModel,
    rawText: input.canonicalRawText,
    images: associatedImages,
    sourceUploadId: input.uploadId,
    sourceMimeType: input.sourceMimeType,
    warnings: [...input.warnings],
    sharedIntro: rewrittenSharedIntro?.statement ?? undefined,
    sharedOutro: rewrittenSharedOutro?.statement ?? undefined,
    subparts: rewrittenSubparts.map((subpart) => ({
      label: subpart.label,
      statement: subpart.statement,
    })),
  };

  return {
    exerciseKey,
    orderIndex: input.orderIndex,
    statement: statementSections.join("\n\n").trim(),
    statementStructure,
  };
}
