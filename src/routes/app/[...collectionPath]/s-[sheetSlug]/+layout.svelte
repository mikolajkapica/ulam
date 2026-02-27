<script lang="ts">
  import * as Drawer from "$lib/components/ui/drawer";
  import * as Resizable from "$lib/components/ui/resizable";
  import { getSheetByPath } from "$lib/features/collections/api.remote";
  import { getProblemTitlesForSheet } from "$lib/features/problems/api.remote";
  import { getSheetUploads } from "$lib/features/sheets/api.remote";
  import ProblemList from "./components/problem-list.svelte";
  import { Button } from "$lib/components/ui/button";
  import { page } from "$app/state";
  import { ChevronLeft, FileText, ListTree } from "@lucide/svelte";
  import {
    SHEET_STATE,
    type SheetState,
  } from "$lib/features/sheets/sheet-state";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";

  const { children } = $props();
  const GROUP_SKELETON_ROWS = [0, 1, 2];

  type ProblemListItem = {
    id: string;
    sourceFileName: string | null;
    title: string;
  };

  type ProblemListUpload = {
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

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived.by(() => {
    const slug = page.params.sheetSlug;
    if (!slug) {
      throw new Error("Missing sheet slug in URL parameters");
    }
    return slug;
  });
  const problemId = $derived(page.params.problemId ?? "");

  const sheetRequest = $derived(getSheetByPath({ collectionPath, sheetSlug }));
  const sheet = $derived(await sheetRequest);
  const problemTitlesRequest = $derived(getProblemTitlesForSheet(sheet.id));
  const uploadsRequest = $derived(
    !problemId ? getSheetUploads({ sheetId: sheet.id }) : [],
  );
  const listDataRequest = $derived.by(async () => {
    const [titlesData, uploadsData] = await Promise.all([
      problemTitlesRequest,
      uploadsRequest,
    ]);

    return {
      problemTitlesData: titlesData,
      uploads: (Array.isArray(uploadsData)
        ? uploadsData
        : []) as ProblemListUpload[],
    };
  });
  const listData = $derived(await listDataRequest);
  const problemTitlesData = $derived(listData?.problemTitlesData ?? null);
  const sheetName = $derived(sheet?.name ?? "Sheet");
  function isSheetState(value: unknown): value is SheetState {
    return (
      typeof value === "string" &&
      (Object.values(SHEET_STATE) as readonly string[]).includes(value)
    );
  }
  const sheetState = $derived.by(() => {
    return isSheetState(sheet.state) ? sheet.state : null;
  });
  const sheetHref = $derived(
    collectionPath
      ? `/app/${collectionPath}/s-${sheetSlug}`
      : `/app/s-${sheetSlug}`,
  );
  const collectionHref = $derived(
    collectionPath ? `/app/${collectionPath}` : "/app",
  );
  const problems = $derived(
    (Array.isArray(problemTitlesData?.problems)
      ? problemTitlesData.problems
      : []) as ProblemListItem[],
  );
  const uploads = $derived((listData?.uploads ?? []) as ProblemListUpload[]);

  const listGroups = $derived.by(() => {
    if (problems.length > 0) {
      return groupProblemsBySource(problems);
    }

    if (sheetState !== SHEET_STATE.PROCESSING) {
      return [];
    }

    return groupPendingUploads(uploads);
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

  usePollingRefresh({
    shouldPoll: () =>
      sheetState === SHEET_STATE.PROCESSING ||
      (sheetState === SHEET_STATE.READY &&
        (problems?.length ?? 0) < (sheet.problemCount ?? 0)),
    refresh: () => {
      sheetRequest.refresh();
      problemTitlesRequest.refresh();
    },
    interval: 1500,
  });

  const problemListProps = $derived({
    listGroups,
    sheetState,
    groupSkeletonRows: GROUP_SKELETON_ROWS,
    sheetHref,
    problemId,
    isGroupCollapsed,
    toggleGroup,
  });
</script>

<div class="flex min-h-screen flex-col">
  <div class="md:hidden">
    <Drawer.Root
      snapPoints={[1, 1.2]}
      fadeFromIndex={0}
      bind:open={ui.isDrawerOpen}
    >
      <Drawer.Content>
        <div class="h-full overflow-hidden">
          <ProblemList {...problemListProps} onItemClick={closeDrawer} />
        </div>
      </Drawer.Content>
    </Drawer.Root>
  </div>

  <div
    class="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:hidden"
  >
    <nav
      aria-label="Mobile sheet navigation"
      class="pointer-events-auto flex w-auto items-center gap-2 rounded-full border border-border/70 bg-background/92 px-2 py-1.5 shadow-[0_18px_36px_-18px_hsl(var(--foreground)/0.45)] backdrop-blur-xl"
    >
      <Button
        href={collectionHref}
        variant="ghost"
        size="icon"
        class="size-10 rounded-full"
        aria-label="Back to collection"
      >
        <ChevronLeft class="h-4 w-4" />
      </Button>
      <Button
        variant={ui.isDrawerOpen ? "secondary" : "default"}
        size="icon"
        class="size-11 rounded-full shadow-none ring-1 ring-border/40"
        onclick={() => (ui.isDrawerOpen = !ui.isDrawerOpen)}
        aria-label={ui.isDrawerOpen
          ? "Hide problems list"
          : "Show problems list"}
      >
        <ListTree class="h-4 w-4" />
      </Button>
      <Button
        href={sheetHref}
        variant="ghost"
        size="icon"
        class="size-10 rounded-full"
        aria-label="Go to sheet"
      >
        <FileText class="h-4 w-4" />
      </Button>
    </nav>
  </div>

  <div class="flex-1" data-vaul-drawer-wrapper>
    <Resizable.PaneGroup
      direction="horizontal"
      class="h-auto overflow-visible!"
    >
      <Resizable.Pane
        class="hidden md:block overflow-visible! min-w-0"
        defaultSize={24}
        minSize={16}
        maxSize={40}
      >
        <aside class="sticky top-0 h-screen flex flex-col border-r">
          <header class="flex shrink-0 items-center border-b p-2">
            <a href={collectionHref}>
              <Button variant="ghost" size="icon" class="h-8 w-8 shrink-0">
                <ChevronLeft class="h-4 w-4" />
              </Button>
            </a>
            <a
              href={sheetHref}
              class="ml-2 truncate text-sm font-semibold hover:underline"
            >
              {sheetName}
            </a>
          </header>
          <div class="flex-1 overflow-y-auto">
            <ProblemList {...problemListProps} onItemClick={closeDrawer} />
          </div>
        </aside>
      </Resizable.Pane>

      <Resizable.Handle class="hidden w-0 hover:bg-border/80 md:flex" />

      <Resizable.Pane defaultSize={76} minSize={40}>
        <main>
          {#key problemId}
            {@render children()}
          {/key}
        </main>
      </Resizable.Pane>
    </Resizable.PaneGroup>
  </div>
</div>
