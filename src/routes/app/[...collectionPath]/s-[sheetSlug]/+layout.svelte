<script lang="ts">
  import * as Drawer from "$lib/components/ui/drawer";
  import * as Resizable from "$lib/components/ui/resizable";
  import { getSheetByPath } from "$lib/features/collections/api.remote";
  import { getProblemsForSheet } from "$lib/features/problems/api.remote";
  import { getSheetUploads } from "$lib/features/sheets/api.remote";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import ProblemListItem from "./components/problem-list-item.svelte";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import { Button } from "$lib/components/ui/button";
  import { page } from "$app/state";
  import {
    ChevronLeft,
    ChevronDown,
    ChevronRight,
    FileText,
    ListTree,
  } from "@lucide/svelte";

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

  const { children } = $props();
  const GROUP_SKELETON_ROWS = [0, 1, 2];
  const PROCESSING_SKELETON_ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived.by(() => {
    const slug = page.params.sheetSlug;
    if (!slug) {
      throw new Error("Missing sheet slug in URL parameters");
    }
    return slug;
  });
  const problemId = $derived(page.params.problemId ?? "");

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
      sheetState === "processing" ||
      problems.some(
        (problem) =>
          problem.state === "pending" ||
          problem.state === "solving" ||
          problem.state === "processing",
      ),
    refresh: () => {
      const currentSheet = sheet;
      if (!currentSheet) {
        return;
      }

      const currentSheetId = currentSheet.id;
      getSheetByPath({ collectionPath, sheetSlug }).refresh();
      getProblemsForSheet(currentSheetId).refresh();
      if (
        !problemId &&
        sheetState === "processing" &&
        problems.length === 0
      ) {
        getSheetUploads({ sheetId: currentSheetId }).refresh();
      }
    },
  });

  const layoutState = {
    GROUP_SKELETON_ROWS,
    PROCESSING_SKELETON_ROWS,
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
</script>

{#snippet problemList()}
  <div class="flex h-full flex-col">
    <ScrollArea class="flex-1">
      <div class="divide-y border-b">
        {#if layoutState.showFileGroups}
          {#each layoutState.listGroups as group (group.key)}
            <button
              type="button"
              onclick={() => layoutState.toggleGroup(group.key)}
              class="flex w-full items-center gap-2 border-t bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/60"
            >
              {#if layoutState.isGroupCollapsed(group.key)}
                <ChevronRight class="h-3 w-3 shrink-0" />
              {:else}
                <ChevronDown class="h-3 w-3 shrink-0" />
              {/if}
              <span class="truncate text-left">{group.label}</span>
              <span class="ml-auto shrink-0 text-[10px]">
                {group.items.length > 0
                  ? group.items.length
                  : group.pendingCount}
              </span>
            </button>

            {#if !layoutState.isGroupCollapsed(group.key)}
              {#if group.items.length > 0}
                {#each group.items as problem (problem.id)}
                  <ProblemListItem
                    href={`${layoutState.sheetHref}/p-${problem.id}`}
                    statement={problem.statement}
                    active={layoutState.problemId === problem.id}
                    onClick={layoutState.closeDrawer}
                  />
                {/each}
              {:else if layoutState.sheetState === "processing"}
                {#each layoutState.GROUP_SKELETON_ROWS as i (i)}
                  <div class="px-4 py-3">
                    <div
                      class="h-4 w-full animate-pulse rounded bg-muted"
                      style="animation-delay: {i * 120}ms"
                    ></div>
                  </div>
                {/each}
              {/if}
            {/if}
          {/each}
        {:else}
          {#each layoutState.problems as problem (problem.id)}
            <ProblemListItem
              href={`${layoutState.sheetHref}/p-${problem.id}`}
              statement={problem.statement}
              active={layoutState.problemId === problem.id}
              onClick={layoutState.closeDrawer}
            />
          {/each}
        {/if}

        {#if layoutState.showProcessingSkeletons}
          {#each layoutState.PROCESSING_SKELETON_ROWS as i (i)}
            <div class="p-4">
              <div
                class="h-4 w-full animate-pulse rounded bg-muted"
                style="animation-delay: {i * 150}ms"
              ></div>
            </div>
          {/each}
        {/if}
      </div>
    </ScrollArea>
  </div>
{/snippet}

{#if layoutState.sheet}
  <div class="flex h-screen flex-col overflow-hidden">
    <div class="md:hidden">
      <Drawer.Root
        snapPoints={[1, 1.2]}
        fadeFromIndex={0}
        bind:open={layoutState.ui.isDrawerOpen}
      >
        <Drawer.Content>
          <div class="h-full overflow-hidden">
            {@render problemList()}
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
          href={layoutState.collectionHref}
          variant="ghost"
          size="icon"
          class="size-10 rounded-full"
          aria-label="Back to collection"
        >
          <ChevronLeft class="h-4 w-4" />
        </Button>
        <Button
          variant={layoutState.ui.isDrawerOpen ? "secondary" : "default"}
          size="icon"
          class="size-11 rounded-full shadow-none ring-1 ring-border/40"
          onclick={() =>
            (layoutState.ui.isDrawerOpen = !layoutState.ui.isDrawerOpen)}
          aria-label={layoutState.ui.isDrawerOpen
            ? "Hide problems list"
            : "Show problems list"}
        >
          <ListTree class="h-4 w-4" />
        </Button>
        <Button
          href={layoutState.sheetHref}
          variant="ghost"
          size="icon"
          class="size-10 rounded-full"
          aria-label="Go to sheet"
        >
          <FileText class="h-4 w-4" />
        </Button>
      </nav>
    </div>

    <div class="flex-1 overflow-hidden" data-vaul-drawer-wrapper>
      <Resizable.PaneGroup direction="horizontal" class="h-full">
        <Resizable.Pane
          class="hidden md:block"
          defaultSize={24}
          minSize={16}
          maxSize={40}
        >
          <aside
            class="hidden h-full flex-col overflow-hidden border-r bg-background md:flex"
          >
            <header class="flex shrink-0 items-center border-b p-2">
              <a href={layoutState.collectionHref}>
                <Button variant="ghost" size="icon" class="h-8 w-8 shrink-0">
                  <ChevronLeft class="h-4 w-4" />
                </Button>
              </a>
              <a
                href={layoutState.sheetHref}
                class="ml-2 truncate text-sm font-semibold hover:underline"
              >
                {layoutState.sheetName}
              </a>
            </header>
            <div class="flex-1 overflow-hidden">
              {@render problemList()}
            </div>
          </aside>
        </Resizable.Pane>

        <Resizable.Handle class="hidden w-0 hover:bg-border/80 md:flex" />

        <Resizable.Pane defaultSize={76} minSize={40}>
          <main class="h-full min-w-0 overflow-hidden px-4 md:px-6 lg:px-8">
            {#key problemId}
              {@render children()}
            {/key}
          </main>
        </Resizable.Pane>
      </Resizable.PaneGroup>
    </div>
  </div>
{/if}



