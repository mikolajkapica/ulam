<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable";
  import * as Drawer from "$lib/components/ui/drawer";
  import { Button } from "$lib/components/ui/button";
  import ProblemList from "$lib/problems/List.svelte";
  import ProblemDetail from "$lib/problems/Detail.svelte";
  import { page } from "$app/state";
  import type { Problem } from "$lib/server/db/schema";
  import { List } from "@lucide/svelte";
  import { createMediaQuery } from "$lib/utils/media";
  import { getProblemsForSheet } from "$lib/problems/api.remote";
  import { getSheetBySlug } from "$lib/sheets/api.remote";

  const collectionSlug = page.params.collectionSlug;
  const sheetSlug = page.params.sheetSlug!;
  const problemId = page.params.problemId;

  const sheet = await getSheetBySlug({
    collectionSlug: collectionSlug ?? null,
    sheetSlug: sheetSlug,
  });

  const problems = sheet ? await getProblemsForSheet(sheet.id) : [];
  const problem = problems?.find((p: Problem) => p.id === problemId);

  let isDrawerOpen = $state(false);
  let isDesktop = $state(true);

  $effect(() => {
    const desktopQuery = createMediaQuery("(min-width: 768px)");
    const unsubscribe = desktopQuery.subscribe((matches) => {
      isDesktop = matches;
    });
    return unsubscribe;
  });
</script>

{#snippet desktop()}
  <div class="h-screen overflow-hidden flex flex-col">
    <main class="flex-1 overflow-hidden">
      <Resizable.PaneGroup direction="horizontal">
        <Resizable.Pane defaultSize={20} minSize={20}>
          {#if problems}
            <ProblemList {problemId} {problems} {collectionSlug} {sheetSlug} />
          {/if}
        </Resizable.Pane>
        <Resizable.Handle />
        <Resizable.Pane defaultSize={80}>
          {#if problem}
            {#key problem.id}
              <ProblemDetail {problem} />
            {/key}
          {:else}
            <div
              class="flex items-center justify-center h-full text-muted-foreground"
            >
              Select a problem to view details
            </div>
          {/if}
        </Resizable.Pane>
      </Resizable.PaneGroup>
    </main>
  </div>
{/snippet}

{#snippet mobile()}
  <div class="h-screen overflow-hidden flex flex-col">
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
              <ProblemList
                {problemId}
                {problems}
                {collectionSlug}
                {sheetSlug}
              />
            {/if}
          </div>
        </Drawer.Content>
      </Drawer.Root>
      <h1 class="ml-2 font-semibold text-sm truncate">
        {problem ? "Problem Details" : "Select a Problem"}
      </h1>
    </header>
    <main class="flex-1 overflow-hidden">
      <Resizable.PaneGroup direction="horizontal">
        <Resizable.Pane defaultSize={100}>
          {#if problem}
            {#key problem.id}
              <ProblemDetail {problem} />
            {/key}
          {:else}
            <div
              class="flex items-center justify-center h-full text-muted-foreground"
            >
              Select a problem to view details
            </div>
          {/if}
        </Resizable.Pane>
      </Resizable.PaneGroup>
    </main>
  </div>
{/snippet}

{#if isDesktop}
  {@render desktop()}
{:else}
  {@render mobile()}
{/if}
