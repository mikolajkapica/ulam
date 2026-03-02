import { Marked } from "marked";
const markedParser = new Marked();

const MARKDOWN_CACHE_MAX_SIZE = 200;
const markdownRenderCache = new Map<string, string>();

function trimMarkdownCache() {
  if (markdownRenderCache.size <= MARKDOWN_CACHE_MAX_SIZE) {
    return;
  }

  const oldestKey = markdownRenderCache.keys().next().value;
  if (oldestKey !== undefined) {
    markdownRenderCache.delete(oldestKey);
  }
}

function getCachedMarkdown(markdown: string): string | undefined {
  return markdownRenderCache.get(markdown);
}

function cacheRenderedMarkdown(markdown: string, rendered: string) {
  markdownRenderCache.set(markdown, rendered);
  trimMarkdownCache();
}

function maskCodeSegments(markdown: string): {
  text: string;
  restore: (input: string) => string;
} {
  const segments: string[] = [];
  let protectedText = markdown;

  const stash = (segment: string): string => {
    const id = segments.length;
    segments.push(segment);
    return `@@CODE_SEGMENT_${id}@@`;
  };

  protectedText = protectedText.replace(/```[\s\S]*?```/g, (segment: string) =>
    stash(segment),
  );
  protectedText = protectedText.replace(/`[^`\n]*`/g, (segment: string) =>
    stash(segment),
  );

  return {
    text: protectedText,
    restore: (input: string) =>
      input.replace(/@@CODE_SEGMENT_(\d+)@@/g, (_, index: string) => {
        return segments[Number(index)] ?? "";
      }),
  };
}

function normalizeOcrEntities(markdown: string): string {
  const { text, restore } = maskCodeSegments(markdown);
  let normalized = text;

  // OCR output can contain repeatedly escaped entities such as "&amp;amp;".
  // Decode a few passes to keep rendering readable without touching code spans.
  for (let i = 0; i < 8; i += 1) {
    const next = normalized
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&nbsp;/gi, " ");
    if (next === normalized) {
      break;
    }
    normalized = next;
  }

  // Legacy Gemini outputs may include full rendered KaTeX HTML fragments.
  // Keep image tags, but strip other embedded HTML tags in this specific case.
  if (/katex-html|katex-mathml/i.test(normalized)) {
    const preservedImageTags: string[] = [];
    normalized = normalized.replace(/<img\b[^>]*>/gi, (tag) => {
      const marker = `@@IMG_TAG_${preservedImageTags.length}@@`;
      preservedImageTags.push(tag);
      return marker;
    });

    normalized = normalized.replace(/<(?!\/?img\b)[^>]+>/gi, "");
    normalized = normalized.replace(/@@IMG_TAG_(\d+)@@/g, (_, index: string) => {
      return preservedImageTags[Number(index)] ?? "";
    });
  }

  return restore(normalized);
}

function maskMathSegments(markdown: string): {
  text: string;
  restore: (input: string) => string;
} {
  const segments: string[] = [];
  let protectedText = markdown;

  const stash = (segment: string): string => {
    const id = segments.length;
    segments.push(segment);
    return `@@MATH_SEGMENT_${id}@@`;
  };

  // Preserve display math blocks before markdown parsing, so Marked does not
  // reinterpret TeX row separators and special characters.
  protectedText = protectedText.replace(/(?<!\\)\$\$[\s\S]*?(?<!\\)\$\$/g, (segment) =>
    stash(segment),
  );

  // Preserve inline math as well for consistency.
  protectedText = protectedText.replace(
    /(?<!\\)\$(?!\$)(?:\\.|[^$\\\n])*(?<!\\)\$/g,
    (segment) => stash(segment),
  );

  return {
    text: protectedText,
    restore: (input: string) =>
      input.replace(/@@MATH_SEGMENT_(\d+)@@/g, (_, index: string) => {
        return segments[Number(index)] ?? "";
      }),
  };
}

export function renderMarkdown(markdown: string): string {
  const normalizedMarkdown = normalizeOcrEntities(markdown);
  const cached = getCachedMarkdown(normalizedMarkdown);
  if (cached !== undefined) {
    return cached;
  }

  const { text: markdownWithMaskedMath, restore: restoreMath } =
    maskMathSegments(normalizedMarkdown);
  const parsed = markedParser.parse(markdownWithMaskedMath) as string;
  const parsedWithMath = restoreMath(parsed);

  cacheRenderedMarkdown(normalizedMarkdown, parsedWithMath);

  return parsedWithMath;
}
