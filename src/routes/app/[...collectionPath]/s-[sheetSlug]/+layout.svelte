<script lang="ts">
  import * as Drawer from "$lib/components/ui/drawer";
  import { Button } from "$lib/components/ui/button";
  import {
    ChevronLeft,
    ChevronDown,
    ChevronRight,
    ListTree,
    FileText,
  } from "@lucide/svelte";
  import { getSheetByPath } from "@/collections/api.remote";
  import { getSheetUploads } from "@/sheets/api.remote";
  import { getProblemsForSheet } from "@/problems/api.remote";
  import { usePollingRefresh } from "@/utils/polling.svelte";
  import { page } from "$app/state";
  import { ScrollArea } from "@/components/ui/scroll-area";
  import * as Resizable from "@/components/ui/resizable";
  import ProblemListItem from "@/components/problem-list/ProblemListItem.svelte";

  const { children } = $props();

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived(page.params.sheetSlug!);
  const sheetData = $derived(
    await (async () => {
      const sheet = await getSheetByPath({ collectionPath, sheetSlug });
      const [problems, uploads] = await Promise.all([
        getProblemsForSheet(sheet.id),
        getSheetUploads({ sheetId: sheet.id }),
      ]);
      return { sheet, problems, uploads };
    })(),
  );
  const sheet = $derived(sheetData?.sheet ?? null);
  const sheetId = $derived(sheet?.id ?? "");
  const sheetName = $derived(sheet?.name ?? "Sheet");
  const sheetState = $derived(sheet?.state ?? "processing");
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

  type Problem = (typeof problems)[number];
  type Upload = (typeof uploads)[number];

  function groupProblemsBySource(problemItems: Problem[]) {
    const grouped: Record<
      string,
      { key: string; label: string; items: Problem[] }
    > = {};
    const orderedKeys: string[] = [];

    for (const problem of problemItems) {
      const key = problem.sourceFileName ?? "__unknown__";
      const label = problem.sourceFileName ?? "Unknown source file";
      const existing = grouped[key];

      if (existing) {
        existing.items.push(problem);
      } else {
        grouped[key] = { key, label, items: [problem] };
        orderedKeys.push(key);
      }
    }

    return orderedKeys.map((key) => grouped[key]);
  }

  function groupUploadsByFile(uploadItems: Upload[]) {
    const grouped: Record<
      string,
      { key: string; label: string; pendingCount: number }
    > = {};
    const orderedKeys: string[] = [];

    for (const upload of uploadItems) {
      const label = upload.fileName ?? "Unknown source file";
      const key = label;
      const existing = grouped[key];

      if (existing) {
        existing.pendingCount += 1;
      } else {
        grouped[key] = { key, label, pendingCount: 1 };
        orderedKeys.push(key);
      }
    }

    return orderedKeys.map((key) => grouped[key]);
  }

  const listGroups = $derived.by(() => {
    const problemGroups = groupProblemsBySource(problems);
    if (problemGroups.length > 0) {
      return problemGroups.map((group) => ({
        key: group.key,
        label: group.label,
        items: group.items,
        pendingCount: 0,
      }));
    }

    if (sheetState !== "processing") {
      return [];
    }

    const uploadGroups = groupUploadsByFile(uploads);
    return uploadGroups.map((group) => ({
      key: group.key,
      label: group.label,
      items: [],
      pendingCount: group.pendingCount,
    }));
  });

  const showFileGroups = $derived(
    listGroups.length > 1 ||
      (sheetState === "processing" && listGroups.length > 0),
  );
  const showProcessingSkeletons = $derived(
    sheetState === "processing" && problems.length === 0,
  );

  // Poll problems list while any problem is in a processing state
  usePollingRefresh({
    shouldPoll: () =>
      sheetState === "processing" ||
      problems.some((p) => p.state === "pending" || p.state === "solving"),
    refresh: () => {
      if (!sheetId) {
        return;
      }
      getSheetByPath({
        collectionPath,
        sheetSlug,
      }).refresh();
      getProblemsForSheet(sheetId).refresh();
      getSheetUploads({ sheetId }).refresh();
    },
  });

  const problemId = $derived(page.params.problemId);
  let isDrawerOpen = $state(false);
  let activeSnapPoint = $state<number | string | null>(1);
  let collapsedGroups = $state<Record<string, boolean>>({});

  function isGroupCollapsed(groupKey: string): boolean {
    return collapsedGroups[groupKey] === true;
  }

  function toggleGroup(groupKey: string) {
    collapsedGroups = {
      ...collapsedGroups,
      [groupKey]: !isGroupCollapsed(groupKey),
    };
  }

  function closeDrawer() {
    isDrawerOpen = false;
  }
</script>

{#snippet list()}
  <div class="flex flex-col h-full">
    <ScrollArea class="flex-1">
      <div class="divide-y border-b">
        {#if showFileGroups}
          {#each listGroups as group (group.key)}
            <button
              type="button"
              onclick={() => toggleGroup(group.key)}
              class="w-full px-4 py-2 bg-muted/40 border-t text-xs font-medium text-muted-foreground flex items-center gap-2 hover:bg-muted/60"
            >
              {#if isGroupCollapsed(group.key)}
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
            {#if !isGroupCollapsed(group.key)}
              {#if group.items.length > 0}
                {#each group.items as p (p.id)}
                  <ProblemListItem
                    href={`${sheetHref}/p-${p.id}`}
                    statement={p.statement}
                    active={problemId === p.id}
                    onClick={closeDrawer}
                  />
                {/each}
              {:else if sheetState === "processing"}
                {#each Array(3) as _, i (i)}
                  <div class="px-4 py-3">
                    <div
                      class="h-4 w-full rounded bg-muted animate-pulse"
                      style="animation-delay: {i * 120}ms"
                    ></div>
                  </div>
                {/each}
              {/if}
            {/if}
          {/each}
        {:else}
          {#each problems as p (p.id)}
            <ProblemListItem
              href={`${sheetHref}/p-${p.id}`}
              statement={p.statement}
              active={problemId === p.id}
              onClick={closeDrawer}
            />
          {/each}
        {/if}
        {#if showProcessingSkeletons}
          {#each Array(10) as _, i (i)}
            <div class="p-4">
              <div
                class="h-4 w-full rounded bg-muted animate-pulse"
                style="animation-delay: {i * 150}ms"
              ></div>
            </div>
          {/each}
        {/if}
      </div>
    </ScrollArea>
  </div>
{/snippet}

{#if sheet}
  <div class="h-screen overflow-hidden flex flex-col">
    {#if isDrawerOpen}
      <button
        type="button"
        class="md:hidden fixed inset-0 z-40 bg-black/55 backdrop-blur-[1px]"
        aria-label="Close problems list"
        onclick={() => (isDrawerOpen = false)}
      ></button>
    {/if}
    <div class="md:hidden">
      <Drawer.Root
        modal={true}
        snapPoints={[1, 1.2]}
        bind:open={isDrawerOpen}
        bind:activeSnapPoint
      >
        <Drawer.Content showOverlay={false}>
          <div class="h-full overflow-hidden">
            {@render list()}
          </div>
        </Drawer.Content>
      </Drawer.Root>
    </div>
    <div
      class="md:hidden pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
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
          variant={isDrawerOpen ? "secondary" : "default"}
          size="icon"
          class="size-11 rounded-full shadow-none ring-1 ring-border/40"
          onclick={() => (isDrawerOpen = !isDrawerOpen)}
          aria-label={isDrawerOpen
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
    <div class="flex-1 overflow-hidden">
      <Resizable.PaneGroup direction="horizontal" class="h-full">
        <Resizable.Pane
          class="hidden md:block"
          defaultSize={24}
          minSize={16}
          maxSize={40}
        >
          <aside
            class="h-full border-r bg-background flex-col overflow-hidden md:flex"
          >
            <header class="flex items-center p-2 border-b shrink-0">
              <a href={collectionHref}>
                <Button variant="ghost" size="icon" class="h-8 w-8 shrink-0">
                  <ChevronLeft class="h-4 w-4" />
                </Button>
              </a>
              <a
                href={sheetHref}
                class="ml-2 font-semibold text-sm truncate hover:underline"
              >
                {sheetName}
              </a>
            </header>
            <div class="flex-1 overflow-hidden">
              {@render list()}
            </div>
          </aside>
        </Resizable.Pane>
        <Resizable.Handle class="hidden md:flex hover:bg-border/80 w-0" />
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
