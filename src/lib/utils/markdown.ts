import katex from "katex";
import { Marked } from "marked";
import markedKatex from "marked-katex-extension";

const markedWithKatex = new Marked(
  markedKatex({
    throwOnError: false,
  }),
);
const markedWithoutKatex = new Marked();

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

function renderDisplayMathBlocks(markdown: string): string {
  const { text, restore } = maskCodeSegments(markdown);
  const rendered = text.replace(
    /\$\$([\s\S]*?)\$\$/g,
    (_, rawContent: string) => {
      const normalizedContent = rawContent
        .replace(/^\r?\n/, "")
        .replace(/\r?\n$/, "")
        .trim();
      return katex.renderToString(normalizedContent, {
        throwOnError: false,
        displayMode: true,
      });
    },
  );

  return restore(rendered);
}

export function renderMarkdown(markdown: string): string {
  const cached = getCachedMarkdown(markdown);
  if (cached !== undefined) {
    return cached;
  }

  const withDisplayMath = renderDisplayMathBlocks(markdown);
  let parsed: string;
  try {
    parsed = markedWithKatex.parse(withDisplayMath) as string;
  } catch {
    // Degrade gracefully when inline math is malformed.
    parsed = markedWithoutKatex.parse(withDisplayMath) as string;
  }

  cacheRenderedMarkdown(markdown, parsed);

  return parsed;
}
