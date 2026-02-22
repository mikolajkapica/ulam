<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable";
  import * as Drawer from "$lib/components/ui/drawer";
  import { Button } from "$lib/components/ui/button";
  import { List, ChevronLeft } from "@lucide/svelte";
  import { getSheetByPath } from "@/collections/api.remote";
  import { getProblemsForSheet } from "@/problems/api.remote";
  import { usePollingRefresh } from "@/utils/polling.svelte";
  import { page } from "$app/state";
  import { ScrollArea } from "@/components/ui/scroll-area";
  import { cn } from "@/utils";

  const { children } = $props();

  const collectionPath = page.params.collectionPath ?? "";

  const sheetSlug = page.params.sheetSlug;
  if (!sheetSlug) {
    throw new Error("Missing sheetSlug in URL parameters");
  }
  const sheet = $derived(await getSheetByPath({ collectionPath, sheetSlug }));
  const sheetHref = $derived(
    collectionPath ? `/${collectionPath}/s-${sheetSlug}` : `/s-${sheetSlug}`,
  );

  const problems = $derived(await getProblemsForSheet(sheet.id));

  // Poll problems list while any problem is in a processing state
  usePollingRefresh({
    shouldPoll: () => sheet.state === "processing",
    refresh: () => getProblemsForSheet(sheet.id).refresh(),
  });

  const problemId = $derived(page.params.problemId);
  let isDrawerOpen = $state(false);
</script>

{#snippet list()}
  <div class="flex flex-col h-full">
    <ScrollArea class="flex-1">
      <div class="divide-y border-b">
        {#each problems as p (p.id)}
          <a
            href={`${collectionPath}/s-${sheetSlug}/p-${p.id}`}
            class={cn(
              "block w-full text-left p-4 pr-0 hover:bg-accent/50",
              problemId === p.id && "bg-accent",
            )}
          >
            <p class="text-sm overflow-hidden whitespace-nowrap">
              {p.statement}
            </p>
          </a>
        {/each}
        {#if sheet.state === "processing" && problems.length === 0}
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

{#snippet desktop()}
  <main class="flex-1 overflow-hidden h-full">
    <Resizable.PaneGroup direction="horizontal" class="h-full">
      <Resizable.Pane defaultSize={20} minSize={10}>
        <div class="flex flex-col h-full">
          <header class="flex items-center p-2 border-b bg-background shrink-0">
            <a href={`/${collectionPath}`}>
              <Button variant="ghost" size="icon" class="h-8 w-8 shrink-0">
                <ChevronLeft class="h-4 w-4" />
              </Button>
            </a>
            <div class="ml-2 flex items-center gap-2">
              <h1 class="font-semibold text-sm truncate">Problems</h1>
              <a
                href={sheetHref}
                class="text-xs text-muted-foreground hover:text-foreground"
              >
                Sheet overview
              </a>
            </div>
          </header>
          <div class="flex-1 overflow-hidden">
            {@render list()}
          </div>
        </div>
      </Resizable.Pane>
      <Resizable.Handle />
      <Resizable.Pane defaultSize={80}>
        <div class="h-full">
          {@render children()}
        </div>
      </Resizable.Pane>
    </Resizable.PaneGroup>
  </main>
{/snippet}

{#snippet mobile()}
  <header class="flex items-center p-2 border-b bg-background">
    <Drawer.Root bind:open={isDrawerOpen}>
      <Button
        variant="ghost"
        size="icon"
        onclick={() => (isDrawerOpen = true)}
        aria-label="Open problems list"
      >
        <List class="h-5 w-5" />
      </Button>
      <Drawer.Content class="h-[80vh]">
        <div class="h-full overflow-hidden">
          {@render list()}
        </div>
      </Drawer.Content>
    </Drawer.Root>
    <div class="ml-2 flex items-center gap-2 flex-1">
      <h1 class="font-semibold text-sm truncate">
        {problemId ? "Problem Details" : "Select a Problem"}
      </h1>
      <a
        href={sheetHref}
        class="text-xs text-muted-foreground hover:text-foreground ml-auto"
      >
        Sheet overview
      </a>
    </div>
  </header>
  <main class="flex-1 overflow-hidden">
    <Resizable.PaneGroup direction="horizontal" class="h-full">
      <Resizable.Pane defaultSize={100}>
        <div class="h-full">
          {@render children()}
        </div>
      </Resizable.Pane>
    </Resizable.PaneGroup>
  </main>
{/snippet}

{#key problemId}
  <!-- Mobile Layout (shown by default, hidden on desktop) -->
  <div class="md:hidden h-screen overflow-hidden flex flex-col">
    {@render mobile()}
  </div>

  <!-- Desktop Layout (hidden by default, shown on desktop) -->
  <div class="hidden md:block h-screen overflow-hidden flex-col">
    {@render desktop()}
  </div>
{/key}
