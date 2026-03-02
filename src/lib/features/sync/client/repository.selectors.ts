import {
  SHEET_STATE,
  type ProblemState,
  type SheetState,
} from "$lib/domain";

const PROBLEM_TITLE_LENGTH = 120;

export type SheetProblemGroupItem = {
  id: string;
  title: string;
  state: ProblemState;
};

export type SheetProblemGroup = {
  key: string;
  label: string;
  uploadId: string | null;
  pending: boolean;
  failed: boolean;
  items: SheetProblemGroupItem[];
};

function toPlainProblemListTitle(statement: string) {
  return statement
    .replace(/\$\$([\s\S]*?)\$\$/g, "$1")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\\\((.*?)\\\)/g, "$1")
    .replace(/\\\[(.*?)\\\]/g, "$1")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_#>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatProblemTitle(statement: string) {
  return toPlainProblemListTitle(statement).slice(0, PROBLEM_TITLE_LENGTH);
}

export function selectSheetProblemGroups(input: {
  problems: {
    id: string;
    sourceUploadId: string | null;
    sourceFileName: string;
    statement: string;
    state: ProblemState;
    orderIndex: number;
    createdAt: number;
  }[];
  uploads: { id: string; fileName: string; createdAt: number }[];
  sheetState: SheetState;
}) {
  const uploadCreatedAtById = new Map(
    input.uploads.map((upload) => [upload.id, upload.createdAt]),
  );
  const sortedProblems = [...input.problems].sort((a, b) => {
    const uploadCreatedAtA = a.sourceUploadId
      ? (uploadCreatedAtById.get(a.sourceUploadId) ?? 0)
      : 0;
    const uploadCreatedAtB = b.sourceUploadId
      ? (uploadCreatedAtById.get(b.sourceUploadId) ?? 0)
      : 0;

    if (uploadCreatedAtA !== uploadCreatedAtB) {
      return uploadCreatedAtA - uploadCreatedAtB;
    }

    if (a.orderIndex !== b.orderIndex) {
      return a.orderIndex - b.orderIndex;
    }

    return a.createdAt - b.createdAt;
  });
  const isSheetProcessing = input.sheetState === SHEET_STATE.PROCESSING;
  const isSheetFailed = input.sheetState === SHEET_STATE.FAILED;

  const groups = new Map<string, SheetProblemGroup>();

  for (const problem of sortedProblems) {
    const key = problem.sourceUploadId ?? problem.sourceFileName;
    const existing = groups.get(key);
    const item: SheetProblemGroupItem = {
      id: problem.id,
      title: formatProblemTitle(problem.statement),
      state: problem.state,
    };

    if (existing) {
      existing.items.push(item);
      continue;
    }

    groups.set(key, {
      key,
      label: problem.sourceFileName,
      uploadId: problem.sourceUploadId,
      pending: false,
      failed: false,
      items: [item],
    });
  }

  for (const upload of input.uploads) {
    if (groups.has(upload.fileName)) {
      const existingByFileName = groups.get(upload.fileName);
      if (existingByFileName && !existingByFileName.uploadId) {
        existingByFileName.uploadId = upload.id;
      }
      continue;
    }

    if (!groups.has(upload.id)) {
      groups.set(upload.id, {
        key: upload.id,
        label: upload.fileName,
        uploadId: upload.id,
        pending: isSheetProcessing,
        failed: isSheetFailed,
        items: [],
      });
    }
  }

  return Array.from(groups.values());
}
