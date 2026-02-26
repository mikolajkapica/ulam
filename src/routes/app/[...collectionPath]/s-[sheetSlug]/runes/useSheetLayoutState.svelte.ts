import { getSheetByPath } from "$lib/features/collections/api.remote";
import { getProblemsForSheet } from "$lib/features/problems/api.remote";
import { getSheetUploads } from "$lib/features/sheets/api.remote";
import { usePollingRefresh } from "$lib/utils/polling.svelte";

type Problem = {
  id: string;
  sourceFileName: string | null;
  state: string;
  statement: string;
};

type Upload = {
  fileName: string | null;
};

type ListGroup = {
  key: string;
  label: string;
  items: Problem[];
  pendingCount: number;
};

export async function useSheetLayoutState({
  collectionPathSource,
  sheetSlugSource,
  problemIdSource,
}: {
  collectionPathSource: () => string;
  sheetSlugSource: () => string;
  problemIdSource: () => string;
}) {
  const collectionPath = $derived(collectionPathSource());
  const sheetSlug = $derived(sheetSlugSource());
  const problemId = $derived(problemIdSource());

  const sheetData = $derived(
    await (async () => {
      const sheet = await getSheetByPath({ collectionPath, sheetSlug });
      const problems = await getProblemsForSheet(sheet.id);
      const shouldFetchUploads =
        !problemId && sheet.state === "processing" && problems.length === 0;
      const uploads = shouldFetchUploads
        ? await getSheetUploads({ sheetId: sheet.id })
        : [];
      return { sheet, problems, uploads };
    })(),
  );

  const sheet = $derived(sheetData?.sheet ?? null);
  const sheetId = $derived(sheet?.id ?? "");
  const sheetName = $derived(sheet?.name ?? "Sheet");
  const sheetState = $derived(sheet?.state ?? null);
  const sheetHref = $derived(
    collectionPath
      ? `/app/${collectionPath}/s-${sheetSlug}`
      : `/app/s-${sheetSlug}`,
  );
  const collectionHref = $derived(
    collectionPath ? `/app/${collectionPath}` : "/app",
  );
  const problems = $derived(
    Array.isArray(sheetData?.problems) ? sheetData.problems : [],
  );
  const uploads = $derived(
    Array.isArray(sheetData?.uploads) ? sheetData.uploads : [],
  );

  function groupProblemsBySource(problemItems: Problem[]): ListGroup[] {
    const grouped: Record<string, ListGroup> = {};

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

  function groupPendingUploads(uploadItems: Upload[]): ListGroup[] {
    const grouped: Record<string, ListGroup> = {};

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

  const listGroups = $derived.by(() => {
    if (problems.length > 0) {
      return groupProblemsBySource(problems);
    }

    if (sheetState !== "processing") {
      return [];
    }

    return groupPendingUploads(uploads);
  });

  const showFileGroups = $derived(
    listGroups.length > 1 ||
      (sheetState === "processing" && listGroups.length > 0),
  );
  const showProcessingSkeletons = $derived(
    sheetState === "processing" && problems.length === 0,
  );

  usePollingRefresh({
    shouldPoll: () => {
      if (!sheet) {
        return false;
      }

      return (
        sheetState === "processing" ||
        problems.some(
          (problem: Problem) =>
            problem.state === "pending" ||
            problem.state === "solving" ||
            problem.state === "processing",
        )
      );
    },
    refresh: () => {
      if (!sheetId) {
        return;
      }

      getSheetByPath({ collectionPath, sheetSlug }).refresh();
      getProblemsForSheet(sheetId).refresh();
      if (!problemId && sheetState === "processing" && problems.length === 0) {
        getSheetUploads({ sheetId }).refresh();
      }
    },
  });

  const ui = $state({
    isDrawerOpen: false,
    collapsedGroups: {} as Record<string, boolean>,
  });

  function isGroupCollapsed(groupKey: string) {
    return ui.collapsedGroups[groupKey] === true;
  }

  function toggleGroup(groupKey: string) {
    ui.collapsedGroups = {
      ...ui.collapsedGroups,
      [groupKey]: !isGroupCollapsed(groupKey),
    };
  }

  function closeDrawer() {
    ui.isDrawerOpen = false;
  }

  return {
    GROUP_SKELETON_ROWS: [0, 1, 2],
    PROCESSING_SKELETON_ROWS: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    ui,
    get sheet() {
      return sheet;
    },
    get problemId() {
      return problemId;
    },
    get sheetName() {
      return sheetName;
    },
    get sheetHref() {
      return sheetHref;
    },
    get collectionHref() {
      return collectionHref;
    },
    get listGroups() {
      return listGroups;
    },
    get showFileGroups() {
      return showFileGroups;
    },
    get showProcessingSkeletons() {
      return showProcessingSkeletons;
    },
    get problems() {
      return problems;
    },
    get sheetState() {
      return sheetState;
    },
    isGroupCollapsed,
    toggleGroup,
    closeDrawer,
  };
}



