<script lang="ts">
  import { onDestroy } from "svelte";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import {
    getSheetPageLocal,
    rememberedUserId,
    subscribeSheetPageLocal,
    syncNow,
    syncState,
  } from "$lib/features/sync/client";
  import { loadWithSyncFallback } from "$lib/features/sync/client/load-with-sync-fallback";
  import {
    getCollectionPathParam,
    getSheetSlugParam,
  } from "$lib/features/sync/client/route-params";
  import { ExternalLink, FileText, Plus } from "@lucide/svelte";

  const { data } = $props<{
    data: {
      user: { id: string } | null;
    };
  }>();

  const userId = $derived.by(() => data.user?.id ?? rememberedUserId.value);
  const collectionPath = $derived(getCollectionPathParam(page.params));
  const sheetSlug = $derived.by(() => getSheetSlugParam(page.params));

  let sheetData = $state<
    | {
        sheet: { id: string; name: string };
        uploads: { id: string; fileName: string }[];
      }
    | null
  >(null);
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

  async function refresh() {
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
      sheetData = null;
      showSheetUnavailable = false;
      clearSheetUnavailableTimer();
      hasLoadedSheet = true;
      return;
    }

    const attemptLookup = () =>
      getSheetPageLocal({ userId, collectionPath, sheetSlug });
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
    });

    if (result) {
      sheetData = result;
      showSheetUnavailable = false;
      clearSheetUnavailableTimer();
      hasLoadedSheet = true;
      return;
    }

    sheetData = null;
    scheduleSheetUnavailable();
    hasLoadedSheet = true;
  }

  $effect(() => {
    void refresh();

    if (!userId) {
      return;
    }

    const stopSheetPageSubscription = subscribeSheetPageLocal({
      userId,
      collectionPath,
      sheetSlug,
      onData: () => {
        void refresh();
      },
      onError: (error) => {
        console.error("Sheet page subscription failed", error);
      },
    });

    return () => {
      stopSheetPageSubscription();
    };
  });

  onDestroy(() => {
    clearSheetUnavailableTimer();
  });
</script>

{#if !sheetData && hasLoadedSheet && showSheetUnavailable}
  <div class="mx-auto max-w-4xl px-4 py-12 text-sm text-muted-foreground">
    Sheet is not available offline yet.
  </div>
{:else if sheetData}
  {@const sheet = sheetData.sheet}
  {@const uploads = sheetData.uploads}

  <div class="mx-auto w-full max-w-4xl space-y-8 px-3 py-10 sm:px-4">
    <header class="flex flex-col md:flex-row md:items-end justify-between gap-6">
      <div class="space-y-1.5 w-full md:w-auto">
        <h1 class="text-3xl font-semibold tracking-tight">
          {sheet.name}
        </h1>
      </div>
    </header>
    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <h2
          class="text-sm font-bold uppercase tracking-widest text-muted-foreground/80"
        >
          Files
        </h2>
      </div>

      {#if uploads.length > 0}
        <div
          class="grid grid-cols-1 divide-y border rounded-lg overflow-hidden bg-card/30"
        >
          {#each uploads as upload (upload.id)}
            <a
              href={resolve(`/raw/${upload.id}`)}
              target="_blank"
              rel="noreferrer"
              class="flex items-center justify-between gap-4 p-4 group hover:bg-muted/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-1"
            >
              <div class="flex items-center gap-4 min-w-0">
                <div
                  class="h-10 w-10 shrink-0 flex items-center justify-center bg-muted rounded-md border shadow-sm overflow-hidden"
                >
                  <FileText
                    class="h-5 w-5 text-muted-foreground/70"
                    strokeWidth={1.5}
                  />
                </div>

                <div class="flex-col min-w-0 flex">
                  <span
                    class="text-sm font-semibold text-foreground/90 truncate group-hover:text-foreground group-hover:underline underline-offset-4 decoration-2 decoration-primary/30"
                  >
                    {upload.fileName}
                  </span>
                </div>
              </div>

              <div
                class="flex items-center gap-2 rounded-md h-8 text-xs font-medium text-muted-foreground group-hover:text-foreground"
              >
                <span>
                  View <ExternalLink class="h-3 w-3 ml-1.5" />
                </span>
              </div>
            </a>
          {/each}
        </div>
      {:else}
        <div
          class="py-16 border-2 border-dashed rounded-xl flex flex-col items-center justify-center text-center bg-muted/20"
        >
          <div
            class="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4"
          >
            <Plus class="h-6 w-6 text-muted-foreground/40" />
          </div>
          <p class="text-sm font-medium text-muted-foreground">
            No resources available.
          </p>
          <p class="text-xs text-muted-foreground/60 mt-1">
            Upload PDF or Image files to begin.
          </p>
        </div>
      {/if}
    </section>
  </div>
{/if}
