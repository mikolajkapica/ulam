import {
  SHEET_STATE,
  type SheetState,
} from "$lib/features/sheets/sheet-state";

export type ProblemListItem = {
  id: string;
  sourceFileName: string | null;
  title: string;
};

export type ProblemListUpload = {
  fileName: string | null;
};

type ProblemListGroup = {
  key: string;
  label: string;
  items: ProblemListItem[];
  pendingCount: number;
};

function groupProblemsBySource(
  problemItems: ProblemListItem[],
): ProblemListGroup[] {
  const grouped: Record<string, ProblemListGroup> = {};

  for (const problem of problemItems) {
    const key = problem.sourceFileName ?? "__unknown__";
    const label = problem.sourceFileName ?? "Unknown source file";
    const existing = grouped[key];

    if (existing) {
      existing.items.push(problem);
      continue;
    }

    grouped[key] = {
      key,
      label,
      items: [problem],
      pendingCount: 0,
    };
  }

  return Object.values(grouped);
}

function groupPendingUploads(
  uploadItems: ProblemListUpload[],
): ProblemListGroup[] {
  const grouped: Record<string, ProblemListGroup> = {};

  for (const upload of uploadItems) {
    const key = upload.fileName ?? "Unknown source file";
    const existing = grouped[key];

    if (existing) {
      existing.pendingCount += 1;
      continue;
    }

    grouped[key] = {
      key,
      label: key,
      items: [],
      pendingCount: 1,
    };
  }

  return Object.values(grouped);
}

export function useProblemListGroups({
  problems,
  uploads,
  sheetState,
}: {
  problems: () => ProblemListItem[];
  uploads: () => ProblemListUpload[];
  sheetState: () => SheetState | null;
}) {
  const listGroups = $derived.by(() => {
    const currentProblems = problems();

    if (currentProblems.length > 0) {
      return groupProblemsBySource(currentProblems);
    }

    if (sheetState() !== SHEET_STATE.PROCESSING) {
      return [];
    }

    return groupPendingUploads(uploads());
  });

  return {
    listGroups,
  };
}


