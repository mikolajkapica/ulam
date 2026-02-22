<script lang="ts">
  import * as Drawer from "$lib/components/ui/drawer";
  import { Button } from "$lib/components/ui/button";
  import {
    List,
    ChevronLeft,
    ChevronDown,
    ChevronRight,
    ChevronUp,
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

  function groupPendingUploadsByFile(uploadItems: Upload[], problemItems: Problem[]) {
    const solvedUploadIds = new Set(
      problemItems
        .map((problem) => problem.sourceUploadId)
        .filter((id): id is string => typeof id === "string"),
    );
    const pendingUploads = uploadItems.filter(
      (upload) => !solvedUploadIds.has(upload.id),
    );
    return groupUploadsByFile(pendingUploads);
  }

  const listGroups = $derived.by(() => {
    const problemGroups = groupProblemsBySource(problems).map((group) => ({
      key: group.key,
      label: group.label,
      items: group.items,
      pendingCount: 0,
    }));
    const pendingUploadGroups =
      sheetState === "processing"
        ? groupPendingUploadsByFile(uploads, problems).map((group) => ({
            key: group.key,
            label: group.label,
            items: [] as Problem[],
            pendingCount: group.pendingCount,
          }))
        : [];

    const groupsByKey: Record<
      string,
      { key: string; label: string; items: Problem[]; pendingCount: number }
    > = {};
    const orderedKeys: string[] = [];

    for (const group of pendingUploadGroups) {
      groupsByKey[group.key] = group;
      orderedKeys.push(group.key);
    }
    for (const group of problemGroups) {
      const existing = groupsByKey[group.key];
      if (existing) {
        existing.items = group.items;
      } else {
        groupsByKey[group.key] = group;
        orderedKeys.push(group.key);
      }
    }

    return orderedKeys.map((key) => groupsByKey[key]);
  });

  const showFileGroups = $derived(
    listGroups.length > 1 ||
      (sheetState === "processing" && listGroups.length > 0),
  );
  const showProcessingSkeletons = $derived(
    sheetState === "processing" && problems.length === 0 && !showFileGroups,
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
  const mobileDrawerPeekHeight = "120px";
  const mobileDrawerExpandedHeight = "85vh";
  let isDrawerOpen = $state(true);
  let mobileActiveSnapPoint = $state<number | string | null>(
    mobileDrawerPeekHeight,
  );
  const isMobileDrawerCollapsed = $derived(
    mobileActiveSnapPoint === mobileDrawerPeekHeight,
  );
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

  function collapseMobileDrawer() {
    isDrawerOpen = true;
    mobileActiveSnapPoint = mobileDrawerPeekHeight;
  }

  function expandMobileDrawer() {
    isDrawerOpen = true;
    mobileActiveSnapPoint = mobileDrawerExpandedHeight;
  }

  // Keep the drawer visible on mobile by snapping to peek instead of closing.
  $effect(() => {
    if (!isDrawerOpen) {
      isDrawerOpen = true;
      mobileActiveSnapPoint = mobileDrawerPeekHeight;
    }
  });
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
              {#if sheetState !== "processing"}
                <span class="ml-auto shrink-0 text-[10px]">
                  {group.items.length > 0
                    ? group.items.length
                    : group.pendingCount}
                </span>
              {/if}
            </button>
            {#if !isGroupCollapsed(group.key)}
              {#if group.items.length > 0}
                {#each group.items as p (p.id)}
                  <ProblemListItem
                    href={`${sheetHref}/p-${p.id}`}
                    onClick={collapseMobileDrawer}
                    statement={p.statement}
                    active={problemId === p.id}
                  />
                {/each}
              {/if}
              {#if sheetState === "processing" && group.pendingCount > 0}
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
              onClick={collapseMobileDrawer}
              statement={p.statement}
              active={problemId === p.id}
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
  <header
    class="flex items-center justify-between p-2 border-b bg-background md:hidden"
  >
    <a href={`/app/${collectionPath}`}>
      <Button
        variant="ghost"
        size="icon"
        class="h-8 w-8 shrink-0"
        aria-label="Back to collection"
      >
        <ChevronLeft class="h-4 w-4" />
      </Button>
    </a>
    <a
      href={sheetHref}
      class="mx-2 flex-1 font-semibold text-sm truncate text-center hover:underline"
    >
      {sheetName}
    </a>
    <Drawer.Root
      bind:open={isDrawerOpen}
      bind:activeSnapPoint={mobileActiveSnapPoint}
      snapPoints={[mobileDrawerPeekHeight, mobileDrawerExpandedHeight]}
      dismissible={false}
      modal={false}
    >
      <Button
        variant="ghost"
        size="icon"
        onclick={expandMobileDrawer}
        aria-label="Open problems list"
      >
        <List class="h-5 w-5" />
      </Button>
      <Drawer.Content showOverlay={false} class="h-[85vh]">
        <div class="h-full overflow-hidden flex flex-col">
          <button
            type="button"
            class="w-full shrink-0 px-4 py-2 border-b bg-background/95 text-muted-foreground text-xs font-medium flex items-center justify-between hover:bg-muted/40"
            onclick={expandMobileDrawer}
          >
            <span class="uppercase tracking-wide">Problems</span>
            <ChevronUp class="h-4 w-4" />
          </button>
          {#if !isMobileDrawerCollapsed}
            <div class="flex-1 overflow-hidden">
              {@render list()}
            </div>
          {/if}
        </div>
      </Drawer.Content>
    </Drawer.Root>
  </header>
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
            <a href={`/app/${collectionPath}`}>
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
