<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable";
  import * as Drawer from "$lib/components/ui/drawer";
  import { Button } from "$lib/components/ui/button";
  import ProblemList from "$lib/problems/List.svelte";
  import ProblemDetail from "$lib/problems/Detail.svelte";
  import type { Problem } from "$lib/server/db/schema";
  import { List, ChevronLeft } from "@lucide/svelte";

  import { getCollectionBySlug } from "@/collections/api.remote";
  import { getSheetBySlug } from "@/sheets/api.remote";
  import { getProblemsForSheet } from "@/problems/api.remote";

  const { collectionSlug, sheetSlug, problemId } = $props<{
    collectionSlug: string | undefined;
    sheetSlug: string;
    problemId: string | undefined;
  }>();

  const collection = $derived(
    collectionSlug ? await getCollectionBySlug(collectionSlug) : null,
  );
  const sheet = $derived(
    await getSheetBySlug({
      collectionId: collection?.id ?? null,
      sheetSlug: sheetSlug,
    }),
  );
  const problems = $derived(sheet ? await getProblemsForSheet(sheet.id) : []);

  let currentProblem = $state<Problem | undefined>(undefined);

  $effect(() => {
    if (problems && problemId) {
      currentProblem = problems.find((p: Problem) => p.id === problemId);
    } else {
      currentProblem = undefined;
    }
  });

  let isDrawerOpen = $state(false);
</script>

{#snippet desktop()}
  <main class="flex-1 overflow-hidden h-full">
    <Resizable.PaneGroup direction="horizontal" class="h-full">
      <Resizable.Pane defaultSize={20} minSize={20}>
        <div class="flex flex-col h-full">
          <header
            class="flex items-center p-2 border-b bg-background flex-shrink-0"
          >
            <a href={collectionSlug ? `/${collectionSlug}` : "/"}>
              <Button variant="ghost" size="icon" class="h-8 w-8 shrink-0">
                <ChevronLeft class="h-4 w-4" />
              </Button>
            </a>
            <h1 class="ml-2 font-semibold text-sm truncate">Problems</h1>
          </header>
          <div class="flex-1 overflow-hidden">
            {#if problems}
              {#key problemId}
                <ProblemList
                  {problemId}
                  {problems}
                  {collectionSlug}
                  {sheetSlug}
                />
              {/key}
            {/if}
          </div>
        </div>
      </Resizable.Pane>
      <Resizable.Handle />
      <Resizable.Pane defaultSize={80}>
        <div class="h-full">
          {#if currentProblem}
            {#key currentProblem.id}
              <ProblemDetail problem={currentProblem} />
            {/key}
          {:else}
            <div
              class="flex items-center justify-center h-full text-muted-foreground"
            >
              Select a problem to view details
            </div>
          {/if}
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
          {#if problems}
            {#key problemId}
              <ProblemList
                {problemId}
                {problems}
                {collectionSlug}
                {sheetSlug}
              />
            {/key}
          {/if}
        </div>
      </Drawer.Content>
    </Drawer.Root>
    <h1 class="ml-2 font-semibold text-sm truncate">
      {currentProblem ? "Problem Details" : "Select a Problem"}
    </h1>
  </header>
  <main class="flex-1 overflow-hidden">
    <Resizable.PaneGroup direction="horizontal" class="h-full">
      <Resizable.Pane defaultSize={100}>
        <div class="h-full">
          {#if currentProblem}
            {#key currentProblem.id}
              <ProblemDetail problem={currentProblem} />
            {/key}
          {:else}
            <div
              class="flex items-center justify-center h-full text-muted-foreground"
            >
              Select a problem to view details
            </div>
          {/if}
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
  <div class="hidden md:block h-screen overflow-hidden flex flex-col">
    {@render desktop()}
  </div>
{/key}
