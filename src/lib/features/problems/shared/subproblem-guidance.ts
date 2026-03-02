export const SUBPROBLEM_GUIDANCE_PREFIX = "__ULAM_SUBPROBLEM_GUIDANCE_V1__";

export type SubproblemGuidanceItem = {
  label: string;
  hintSteps: string[];
  solution: string;
};

export type SubproblemSection = {
  label: string;
  statement: string;
};

function normalizeLabel(label: string) {
  return label.trim().toLowerCase();
}

function normalizeItem(item: SubproblemGuidanceItem): SubproblemGuidanceItem | null {
  const label = normalizeLabel(item.label);
  if (!label) {
    return null;
  }

  return {
    label,
    hintSteps: item.hintSteps
      .map((hint) => hint.trim())
      .filter((hint) => hint.length > 0),
    solution: item.solution.trim(),
  };
}

export function encodeSubproblemGuidanceMarker(items: SubproblemGuidanceItem[]) {
  const normalized = items
    .map(normalizeItem)
    .filter((item): item is SubproblemGuidanceItem => Boolean(item));

  if (normalized.length === 0) {
    return null;
  }

  return `${SUBPROBLEM_GUIDANCE_PREFIX}${JSON.stringify({ items: normalized })}`;
}

export function parseSubproblemGuidanceFromHintSteps(hintSteps: string[] | null) {
  if (!hintSteps || hintSteps.length === 0) {
    return {
      guidance: [] as SubproblemGuidanceItem[],
      plainHintSteps: [] as string[],
    };
  }

  const guidance: SubproblemGuidanceItem[] = [];
  const plainHintSteps: string[] = [];

  for (const hint of hintSteps) {
    if (!hint.startsWith(SUBPROBLEM_GUIDANCE_PREFIX)) {
      plainHintSteps.push(hint);
      continue;
    }

    const rawPayload = hint.slice(SUBPROBLEM_GUIDANCE_PREFIX.length);
    try {
      const parsed = JSON.parse(rawPayload) as {
        items?: Array<{
          label?: string;
          hintSteps?: string[];
          solution?: string;
        }>;
      };

      for (const candidate of parsed.items ?? []) {
        if (
          typeof candidate?.label !== "string" ||
          !Array.isArray(candidate.hintSteps) ||
          typeof candidate.solution !== "string"
        ) {
          continue;
        }

        const normalized = normalizeItem({
          label: candidate.label,
          hintSteps: candidate.hintSteps,
          solution: candidate.solution,
        });
        if (normalized) {
          guidance.push(normalized);
        }
      }
    } catch {
      plainHintSteps.push(hint);
    }
  }

  return {
    guidance,
    plainHintSteps,
  };
}

export function detectSubproblemLabels(statement: string) {
  const lines = statement.replace(/\r\n?/g, "\n").split("\n");
  const seen: Record<string, true> = {};
  const labels: string[] = [];

  for (const line of lines) {
    const match = line.match(/^\s*\(?([a-z])[\).]\s*/i);
    if (!match?.[1]) {
      continue;
    }

    const label = match[1].toLowerCase();
    if (seen[label]) {
      continue;
    }

    seen[label] = true;
    labels.push(label);
  }

  return labels;
}

export function parseSubproblemSections(input: {
  statement: string;
  statementStructure?: unknown;
}) {
  const fromStructure = parseSubproblemSectionsFromStructure(input.statementStructure);
  if (fromStructure.parts.length >= 2) {
    return fromStructure;
  }

  return parseSubproblemSectionsFromStatement(input.statement);
}

function parseSubproblemSectionsFromStructure(raw: unknown) {
  if (!raw || typeof raw !== "object") {
    return { sharedIntro: "", parts: [] as SubproblemSection[] };
  }

  const candidate = raw as {
    sharedIntro?: unknown;
    subparts?: Array<{ label?: unknown; statement?: unknown }>;
  };

  const parts: SubproblemSection[] = [];
  const seen: Record<string, true> = {};
  for (const subpart of candidate.subparts ?? []) {
    if (typeof subpart?.label !== "string" || typeof subpart.statement !== "string") {
      continue;
    }

    const label = normalizeLabel(subpart.label);
    const statement = subpart.statement.trim();
    if (!label || !statement || seen[label]) {
      continue;
    }

    seen[label] = true;
    parts.push({ label, statement });
  }

  return {
    sharedIntro: typeof candidate.sharedIntro === "string" ? candidate.sharedIntro.trim() : "",
    parts,
  };
}

function parseSubproblemSectionsFromStatement(statement: string) {
  const lines = statement.replace(/\r\n?/g, "\n").split("\n");
  const sharedIntroLines: string[] = [];
  const parts: Array<{ label: string; lines: string[] }> = [];
  const seen: Record<string, true> = {};
  let active: { label: string; lines: string[] } | null = null;

  for (const line of lines) {
    const match = line.match(/^\s*\(?([a-z])[\).]\s*(.*)$/i);
    if (match?.[1]) {
      const label = normalizeLabel(match[1]);
      if (!seen[label]) {
        if (active) {
          parts.push(active);
        }
        seen[label] = true;
        active = { label, lines: [] };
        const remainder = match[2]?.trim() ?? "";
        if (remainder.length > 0) {
          active.lines.push(remainder);
        }
        continue;
      }
    }

    if (active) {
      active.lines.push(line.trimEnd());
    } else {
      sharedIntroLines.push(line.trimEnd());
    }
  }

  if (active) {
    parts.push(active);
  }

  return {
    sharedIntro: sharedIntroLines.join("\n").trim(),
    parts: parts.map((part) => ({
      label: part.label,
      statement: part.lines.join("\n").trim(),
    })),
  };
}

const SUBPROBLEM_ANSWER_HEADING_PREFIX = "### Part ";

export function parseSubproblemAnswerMap(input: {
  serialized: string | null | undefined;
  labels: string[];
}) {
  const fallback = Object.fromEntries(input.labels.map((label) => [label, ""])) as Record<
    string,
    string
  >;
  const serialized = input.serialized?.trim() ?? "";
  if (!serialized) {
    return fallback;
  }

  const headingRegex = /^### Part ([a-z])\s*$/gim;
  const headings = Array.from(serialized.matchAll(headingRegex)).map((match) => ({
    label: normalizeLabel(match[1] ?? ""),
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));

  if (headings.length === 0) {
    const first = input.labels[0];
    if (!first) {
      return fallback;
    }

    return {
      ...fallback,
      [first]: serialized,
    };
  }

  const answers = { ...fallback };
  const labelSet: Record<string, true> = Object.fromEntries(input.labels.map((label) => [label, true]));
  for (let i = 0; i < headings.length; i += 1) {
    const current = headings[i];
    if (!labelSet[current.label]) {
      continue;
    }

    const next = headings[i + 1];
    answers[current.label] = serialized.slice(current.end, next?.start).trim();
  }

  return answers;
}

export function serializeSubproblemAnswerMap(input: {
  labels: string[];
  answers: Record<string, string>;
}) {
  return input.labels
    .map((label) => `${SUBPROBLEM_ANSWER_HEADING_PREFIX}${label}\n${(input.answers[label] ?? "").trim()}`)
    .join("\n\n")
    .trim();
}
