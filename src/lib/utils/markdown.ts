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

function normalizeDisplayMath(markdown: string): string {
  // marked-katex-extension requires $$ delimiters to be on separate lines.
  return markdown.replace(/\$\$([\s\S]*?)\$\$/g, (_, rawContent: string) => {
    const content = rawContent
      .replace(/^\r?\n/, "")
      .replace(/\r?\n$/, "")
      .trim();
    return `$$\n${content}\n$$`;
  });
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

function renderDisplayMath(markdown: string): string {
  const { text, restore } = maskCodeSegments(markdown);
  const rendered = text.replace(
    /\$\$\s*([\s\S]*?)\s*\$\$/g,
    (_, rawContent: string) =>
      katex.renderToString(rawContent.trim(), {
        throwOnError: false,
        displayMode: true,
      }),
  );
  return restore(rendered);
}

export function renderMarkdown(markdown: string): string {
  const cached = markdownRenderCache.get(markdown);
  if (cached !== undefined) {
    return cached;
  }

  const withDisplayMath = renderDisplayMath(normalizeDisplayMath(markdown));
  let parsed: string;
  try {
    parsed = markedWithKatex.parse(withDisplayMath) as string;
  } catch {
    // Degrade gracefully when inline math is malformed.
    parsed = markedWithoutKatex.parse(withDisplayMath) as string;
  }
  markdownRenderCache.set(markdown, parsed);

  // Trim oldest cache entry to keep memory bounded.
  if (markdownRenderCache.size > MARKDOWN_CACHE_MAX_SIZE) {
    const oldestKey = markdownRenderCache.keys().next().value;
    if (oldestKey !== undefined) {
      markdownRenderCache.delete(oldestKey);
    }
  }

  return parsed;
}
