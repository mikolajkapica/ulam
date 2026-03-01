<script lang="ts">
  import { onDestroy } from "svelte";
  import type { Snippet } from "svelte";
  import { page } from "$app/state";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import * as Drawer from "$lib/components/ui/drawer";
  import * as Resizable from "$lib/components/ui/resizable";
  import { Button, buttonVariants } from "$lib/components/ui/button";
  import { PROBLEM_STATE, type ProblemState } from "$lib/domain";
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
    localChangeTick,
    rememberedUserId,
    syncNow,
    syncState,
  } from "$lib/features/sync/client";

  const { children, data } = $props<{
    children: Snippet;
    data: {
      user?: { id: string } | null;
    };
  }>();

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived.by(() => {
    const slug = page.params.sheetSlug;
    if (!slug) {
      throw new Error("Missing sheet slug in URL parameters");
    }
    return slug;
  });
  const userId = $derived.by(() => data.user?.id ?? $rememberedUserId);

  const problemId = $derived(page.params.problemId ?? null);

  const collectionHref = $derived(
    collectionPath ? `/app/${collectionPath}` : "/app",
  );
  const sheetHref = $derived(`${collectionHref}/s-${sheetSlug}`);

  let sheetWithProblems = $state<{
    sheet: {
      id: string;
      name: string;
      state: string;
    };
    groups: {
      key: string;
      label: string;
      pending: boolean;
      items: { id: string; title: string; state: ProblemState }[];
    }[];
  } | null>(null);
  let hasLoadedSheet = $state(false);
  let isResolvingMissingSheet = $state(false);
  let showSheetUnavailable = $state(false);
  let sheetUnavailableTimer: ReturnType<typeof setTimeout> | null = null;
  let lastSheetLookupKey = $state<string | null>(null);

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

    const result = await attemptLookup();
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

    if (!isResolvingMissingSheet && userId && $syncState.status !== "offline") {
      isResolvingMissingSheet = true;
      try {
        await syncNow(userId);
        if (isStaleLookup()) {
          return;
        }

        const retried = await attemptLookup();
        if (isStaleLookup()) {
          return;
        }

        if (retried) {
          sheetWithProblems = retried;
          showSheetUnavailable = false;
          clearSheetUnavailableTimer();
          hasLoadedSheet = true;
          return;
        }
      } finally {
        isResolvingMissingSheet = false;
      }
    }

    scheduleSheetUnavailable();
    hasLoadedSheet = true;
  }

  onDestroy(() => {
    clearSheetUnavailableTimer();
  });

  $effect(() => {
    const _tick = $localChangeTick;
    void refreshLocalSheetData();
  });

  usePollingRefresh({
    shouldPoll: () =>
      Boolean(
        userId &&
        sheetWithProblems?.groups.some((group) =>
          group.pending ||
          group.items.some((problem) => isProblemStillProcessing(problem.state)),
        ) &&
        $syncState.status !== "offline",
      ),
    refresh: async () => {
      if (userId) {
        await syncNow(userId);
      }
    },
    interval: 3000,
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
    return (
      problemState === PROBLEM_STATE.PENDING ||
      problemState === PROBLEM_STATE.PROCESSING ||
      problemState === PROBLEM_STATE.SOLVING
    );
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
    <div class="flex h-full flex-col">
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
              <span class="ml-auto shrink-0 text-[10px]">
                {group.pending ? "Pending" : ""}
              </span>
            </button>

            {#if !isGroupCollapsed(group.key)}
              {#if group.items.length > 0}
                {#each group.items as problem (problem.id)}
                  <a
                    href={`${sheetHref}/p-${problem.id}`}
                    onclick={closeDrawer}
                    class={cn(
                      "block w-full text-left p-4 pr-0 hover:bg-accent/50",
                      problemId === problem.id && "bg-accent",
                    )}
                  >
                    <div class="flex items-center gap-2 min-w-0">
                      {#if isProblemStillProcessing(problem.state)}
                        <span class="processing-dot" aria-hidden="true"></span>
                      {/if}
                      <p class="text-sm overflow-hidden whitespace-nowrap truncate">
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
              {/if}
            {/if}
          {/each}
        </div>
      </ScrollArea>
    </div>
  {/snippet}

  <div class="flex min-h-screen flex-col">
    <div class="md:hidden">
      <Drawer.Root
        bind:open={isDrawerOpen}
        shouldScaleBackground={false}
      >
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
      </Drawer.Root>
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
  <div class="flex min-h-screen flex-col">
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
      </Drawer.Root>
    </div>

    <main class="flex-1">
      {@render children()}
    </main>
  </div>
{/if}

<style>
  .processing-dot {
    display: inline-block;
    width: 0.5rem;
    height: 0.5rem;
    flex-shrink: 0;
    border-radius: 9999px;
    background-color: var(--primary);
    opacity: 0.7;
    animation: processing-dot-pulse 2.2s ease-in-out infinite;
  }

  @keyframes processing-dot-pulse {
    0% {
      transform: scale(0.9);
      opacity: 0.55;
    }
    50% {
      transform: scale(1);
      opacity: 0.85;
    }
    100% {
      transform: scale(0.9);
      opacity: 0.55;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .processing-dot {
      animation: none;
    }
  }
</style>
