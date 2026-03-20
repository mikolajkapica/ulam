<script lang="ts">
  import { onDestroy } from "svelte";
  import type { Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { retryUploadExtraction } from "$lib/features/problems/api.remote";
  import * as Drawer from "$lib/components/ui/drawer";
  import * as Resizable from "$lib/components/ui/resizable";
  import { Button, buttonVariants } from "$lib/components/ui/button";
  import { isProblemInFlight, type ProblemState } from "$lib/domain";
  import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    FileText,
    ListTree,
  } from "@lucide/svelte";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import { cn } from "tailwind-variants";
  import {
    getSheetLayoutLocal,
    rememberedUserId,
    subscribeSheetLayoutLocal,
    syncNow,
    syncState,
    usePollingRefresh,
  } from "$lib/features/sync/client";
  import { runRemoteAction } from "$lib/utils/remote-action";
  import { loadWithSyncFallback } from "$lib/features/sync/client/load-with-sync-fallback";
  import {
    getCollectionPathParam,
    getSheetSlugParam,
  } from "$lib/features/sync/client/route-params";

  const { children, data } = $props<{
    children: Snippet;
    data: {
      user?: { id: string } | null;
    };
  }>();

  const collectionPath = $derived(getCollectionPathParam(page.params));
  const sheetSlug = $derived.by(() => getSheetSlugParam(page.params));
  const userId = $derived.by(() => data.user?.id ?? rememberedUserId.value);

  const problemId = $derived(page.params.problemId ?? null);
  const problemListPaneAutoSaveId = $derived.by(() =>
    userId ? `ulam:problem-list-pane:${userId}` : "ulam:problem-list-pane:anon",
  );

  const resolvedCollectionHref = $derived(
    collectionPath
      ? resolve("/app/[...collectionPath]", { collectionPath })
      : resolve("/app"),
  );
  const resolvedSheetHref = $derived(
    resolve("/app/[...collectionPath]/s-[sheetSlug]", {
      collectionPath,
      sheetSlug,
    }),
  );

  let sheetWithProblems = $state<{
    sheet: {
      id: string;
      name: string;
      state: string;
      errorMessage: string | null;
    };
    groups: {
      key: string;
      label: string;
      uploadId: string | null;
      pending: boolean;
      failed: boolean;
      items: { id: string; title: string; state: ProblemState }[];
    }[];
  } | null>(null);
  let hasLoadedSheet = $state(false);
  let isResolvingMissingSheet = $state(false);
  let showSheetUnavailable = $state(false);
  let sheetUnavailableTimer: ReturnType<typeof setTimeout> | null = null;
  let lastSheetLookupKey = $state<string | null>(null);
  let autoExtractionStartedByUploadId = $state<Record<string, true>>({});
  let autoExtractionInFlightUploadId = $state<string | null>(null);

  function clearSheetUnavailableTimer() {
    if (sheetUnavailableTimer) {
      clearTimeout(sheetUnavailableTimer);
      sheetUnavailableTimer = null;
    }
  }

  function scheduleSheetUnavailable() {
    if (showSheetUnavailable || sheetUnavailableTimer) {
      return;
    }

    sheetUnavailableTimer = setTimeout(() => {
      showSheetUnavailable = true;
      sheetUnavailableTimer = null;
    }, 1400);
  }

  async function refreshLocalSheetData() {
    const currentSheetLookupKey = userId
      ? `${userId}:${collectionPath}:${sheetSlug}`
      : null;
    if (lastSheetLookupKey !== currentSheetLookupKey) {
      lastSheetLookupKey = currentSheetLookupKey;
      hasLoadedSheet = false;
      showSheetUnavailable = false;
      clearSheetUnavailableTimer();
      autoExtractionStartedByUploadId = {};
      autoExtractionInFlightUploadId = null;
    }

    if (!userId) {
      sheetWithProblems = null;
      showSheetUnavailable = false;
      clearSheetUnavailableTimer();
      hasLoadedSheet = true;
      return;
    }

    const attemptLookup = () =>
      getSheetLayoutLocal({
        userId,
        collectionPath,
        sheetSlug,
      });
    const lookupKeyAtStart = currentSheetLookupKey;
    const isStaleLookup = () => lastSheetLookupKey !== lookupKeyAtStart;

    const result = await loadWithSyncFallback({
      lookup: attemptLookup,
      sync: async () => {
        if (!userId) {
          return;
        }

        isResolvingMissingSheet = true;
        try {
          await syncNow(userId);
        } finally {
          isResolvingMissingSheet = false;
        }
      },
      canSync:
        Boolean(userId) &&
        !isResolvingMissingSheet &&
        syncState.status !== "offline",
      isStale: isStaleLookup,
    });

    if (isStaleLookup()) {
      return;
    }

    if (result) {
      sheetWithProblems = result;
      showSheetUnavailable = false;
      clearSheetUnavailableTimer();
      hasLoadedSheet = true;
      return;
    }

    sheetWithProblems = null;
    scheduleSheetUnavailable();
    hasLoadedSheet = true;
  }

  onDestroy(() => {
    clearSheetUnavailableTimer();
  });

  $effect(() => {
    void refreshLocalSheetData();

    if (!userId) {
      return;
    }

    const stopSheetLayoutSubscription = subscribeSheetLayoutLocal({
      userId,
      collectionPath,
      sheetSlug,
      onData: () => {
        void refreshLocalSheetData();
      },
      onError: (error) => {
        console.error("Sheet layout subscription failed", error);
      },
    });

    return () => {
      stopSheetLayoutSubscription();
    };
  });

  usePollingRefresh({
    shouldPoll: () =>
      Boolean(
        userId &&
        sheetWithProblems?.groups.some(
          (group) =>
            group.pending ||
            group.items.some((problem) =>
              isProblemStillProcessing(problem.state),
            ),
        ) &&
        syncState.status !== "offline",
      ),
    refresh: async () => {
      if (userId) {
        await syncNow(userId);
      }
    },
    interval: 3000,
  });

  $effect(() => {
    if (
      !userId ||
      !sheetWithProblems ||
      syncState.status === "offline" ||
      autoExtractionInFlightUploadId
    ) {
      return;
    }

    let uploadId: string | null = null;
    for (const group of sheetWithProblems.groups) {
      if (!group.pending || !group.uploadId) {
        continue;
      }

      if (autoExtractionStartedByUploadId[group.uploadId]) {
        continue;
      }

      uploadId = group.uploadId;
      break;
    }

    if (!uploadId) {
      return;
    }

    autoExtractionStartedByUploadId = {
      ...autoExtractionStartedByUploadId,
      [uploadId]: true,
    };
    autoExtractionInFlightUploadId = uploadId;

    void retryUploadExtraction({
      sheetId: sheetWithProblems.sheet.id,
      uploadId,
    })
      .catch((error) => {
        console.error("Automatic upload extraction start failed", error);
      })
      .finally(() => {
        if (autoExtractionInFlightUploadId === uploadId) {
          autoExtractionInFlightUploadId = null;
        }
      });
  });

  let collapsedGroups = $state<Record<string, boolean>>({});
  let isDrawerOpen = $state(false);

  function isGroupCollapsed(groupKey: string) {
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

  function toggleDrawer() {
    isDrawerOpen = !isDrawerOpen;
  }

  function isProblemStillProcessing(problemState: ProblemState) {
    return isProblemInFlight(problemState);
  }

  async function handleRetryExtraction(group: { uploadId: string | null }) {
    if (!userId || !group.uploadId || !sheetWithProblems?.sheet.id) {
      return;
    }
    const sheetId = sheetWithProblems.sheet.id;
    const uploadId = group.uploadId;

    const nextStarted = { ...autoExtractionStartedByUploadId };
    delete nextStarted[uploadId];
    autoExtractionStartedByUploadId = nextStarted;
    if (autoExtractionInFlightUploadId === uploadId) {
      autoExtractionInFlightUploadId = null;
    }

    await runRemoteAction({
      errorMessage: "Failed to start extraction retry",
      successMessage: "Retry started",
      action: () =>
        retryUploadExtraction({
          sheetId,
          uploadId,
        }),
      refresh: async () => {
        await syncNow(userId);
      },
    });
  }
</script>

{#if !sheetWithProblems && hasLoadedSheet && showSheetUnavailable}
  <div class="mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground">
    Sheet is not available offline yet.
  </div>
{:else if sheetWithProblems}
  {@const sheet = sheetWithProblems.sheet}
  {@const groups = sheetWithProblems.groups}

  {#snippet problemList()}
    <div class="flex h-full flex-col bg-background">
      <ScrollArea class="flex-1">
        <div class="divide-y border-b">
          {#each groups as group (group.key)}
            <button
              type="button"
              onclick={() => toggleGroup(group.key)}
              class="flex w-full items-center gap-2 border-t bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/60"
            >
              {#if isGroupCollapsed(group.key)}
                <ChevronRight class="h-3 w-3 shrink-0" />
              {:else}
                <ChevronDown class="h-3 w-3 shrink-0" />
              {/if}
              <span class="truncate text-left">{group.label}</span>
              {#if group.pending}
                <span class="ml-auto shrink-0 text-[10px]"> Pending </span>
              {:else if group.failed}
                <span class="ml-auto shrink-0 text-[10px] text-destructive">
                  Failed
                </span>
              {/if}
            </button>

            {#if !isGroupCollapsed(group.key)}
              {#if group.items.length > 0}
                {#each group.items as problem (problem.id)}
                  <a
                    href={resolve(
                      "/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]",
                      {
                        collectionPath,
                        sheetSlug,
                        problemId: problem.id,
                      },
                    )}
                    onclick={closeDrawer}
                    class={cn(
                      "block w-full text-left p-4 pr-0 hover:bg-accent/50",
                      problemId === problem.id && "bg-accent",
                    )}
                  >
                    <div class="flex items-center min-w-0">
                      <p
                        class="text-sm overflow-hidden whitespace-nowrap"
                      >
                        {problem.title}
                      </p>
                    </div>
                  </a>
                {/each}
              {:else if group.pending}
                {#each Array(3) as _, i (i)}
                  <div class="px-4 py-3">
                    <div
                      class="h-4 w-full animate-pulse rounded bg-muted"
                      style="animation-delay: {i * 120}ms"
                    ></div>
                  </div>
                {/each}
              {:else if group.failed}
                <div class="px-4 py-3 space-y-2">
                  <p class="text-xs text-destructive">
                    Extraction failed for this upload.
                  </p>
                  {#if sheet.errorMessage}
                    <p class="text-xs text-muted-foreground line-clamp-2">
                      {sheet.errorMessage}
                    </p>
                  {/if}
                  <Button
                    variant="outline"
                    size="sm"
                    class="h-7"
                    disabled={syncState.status === "offline" || !group.uploadId}
                    onclick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      void handleRetryExtraction(group);
                    }}
                  >
                    Retry
                  </Button>
                </div>
              {/if}
            {/if}
          {/each}
        </div>
      </ScrollArea>
    </div>
  {/snippet}

  <div class="flex min-h-screen flex-col">
    <div class="md:hidden">
      <Drawer.Root bind:open={isDrawerOpen} shouldScaleBackground={false}>
        <Drawer.Content class="z-[60] h-[72dvh] max-h-[85dvh] md:hidden">
          <div class="h-full overflow-hidden">
            {@render problemList()}
          </div>
        </Drawer.Content>
        <div
          class="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:hidden"
        >
          <nav
            aria-label="Mobile sheet navigation"
            class="pointer-events-auto flex w-auto items-center gap-2 rounded-full border border-border/70 bg-background/92 px-2 py-1.5 shadow-[0_18px_36px_-18px_hsl(var(--foreground)/0.45)] backdrop-blur-xl"
          >
            <Button
              href={resolvedCollectionHref}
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
              class={cn(
                buttonVariants({
                  variant: isDrawerOpen ? "secondary" : "default",
                  size: "icon",
                }),
                "size-11 rounded-full shadow-none ring-1 ring-border/40",
              )}
              onclick={toggleDrawer}
              aria-label={isDrawerOpen
                ? "Hide problems list"
                : "Show problems list"}
            >
              <ListTree class="h-4 w-4" />
            </Button>
            <Button
              href={resolvedSheetHref}
              variant="ghost"
              size="icon"
              class="size-10 rounded-full"
              aria-label="Go to sheet"
            >
              <FileText class="h-4 w-4" />
            </Button>
          </nav>
        </div>
      </Drawer.Root>
    </div>

    <div class="flex-1" data-vaul-drawer-wrapper>
      <Resizable.PaneGroup
        direction="horizontal"
        autoSaveId={problemListPaneAutoSaveId}
        class="h-auto overflow-visible!"
      >
        <Resizable.Pane
          class="hidden md:block overflow-visible! min-w-0"
          defaultSize={24}
          minSize={16}
          maxSize={40}
        >
          <aside class="sticky top-0 h-screen flex flex-col border-r">
            <header class="flex shrink-0 items-center border-b p-2 bg-background">
              <a
                href={resolve("/app/[...collectionPath]", {
                  collectionPath,
                })}
              >
                <Button variant="ghost" size="icon" class="h-8 w-8 shrink-0">
                  <ChevronLeft class="h-4 w-4" />
                </Button>
              </a>
              <a
                href={resolve("/app/[...collectionPath]/s-[sheetSlug]", {
                  collectionPath,
                  sheetSlug,
                })}
                class="ml-2 truncate text-sm font-semibold hover:underline"
              >
                {sheet.name}
              </a>
            </header>
            <div class="flex-1 overflow-y-auto">
              {@render problemList()}
            </div>
          </aside>
        </Resizable.Pane>

        <Resizable.Handle class="hidden w-0 hover:bg-border/80 md:flex" />

        <Resizable.Pane defaultSize={76} minSize={40}>
          <main>
            {@render children()}
          </main>
        </Resizable.Pane>
      </Resizable.PaneGroup>
    </div>
  </div>
{:else}
  <!-- <div class="flex min-h-screen flex-col">
    <div class="md:hidden">
      <Drawer.Root
        bind:open={isDrawerOpen}
        shouldScaleBackground={false}
      >
        <Drawer.Content class="z-[60] h-[72dvh] max-h-[85dvh] md:hidden">
          <div class="p-4 text-sm text-muted-foreground">
            Loading problems list...
          </div>
        </Drawer.Content>
        <div
          class="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:hidden"
        >
          <nav
            aria-label="Mobile sheet navigation"
            class="pointer-events-auto flex w-auto items-center gap-2 rounded-full border border-border/70 bg-background/92 px-2 py-1.5 shadow-[0_18px_36px_-18px_hsl(var(--foreground)/0.45)] backdrop-blur-xl"
          >
            <Button
              href={resolvedCollectionHref}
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
              class={cn(
                buttonVariants({
                  variant: isDrawerOpen ? "secondary" : "default",
                  size: "icon",
                }),
                "size-11 rounded-full shadow-none ring-1 ring-border/40",
              )}
              onclick={toggleDrawer}
              aria-label={isDrawerOpen
                ? "Hide problems list"
                : "Show problems list"}
            >
              <ListTree class="h-4 w-4" />
            </Button>
            <Button
              href={resolvedSheetHref}
              variant="ghost"
              size="icon"
              class="size-10 rounded-full"
              aria-label="Go to sheet"
            >
              <FileText class="h-4 w-4" />
            </Button>
          </nav>
        </div>
      </Drawer.Root>
    </div>

    <main class="flex-1 p-4 text-sm text-muted-foreground">
      Loading sheet...
    </main>
  </div> -->
{/if}
