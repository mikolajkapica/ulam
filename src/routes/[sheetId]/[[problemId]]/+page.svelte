<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable/index.js";
  import * as Drawer from "$lib/components/ui/drawer/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import ProblemList from "$lib/components/ProblemList.svelte";
  import ProblemDetail from "$lib/components/ProblemDetail.svelte";
  import { page } from "$app/state";
  import type { Problem, Sheet } from "$lib/db";
  import { List } from "@lucide/svelte";
  import { onMount } from "svelte";

  const { data } = $props<{ data: { sheet: Sheet; problems: Problem[] } }>();

  const sheetId = $derived(page.params.sheetId!);
  const problemId = $derived(page.params.problemId);
  const collectionId = $derived(data.sheet?.collectionId ?? null);

  const problem = $derived(
    data.problems?.find((p: Problem) => p.id === problemId),
  );

  let isDesktop = $state(true);
  let isDrawerOpen = $state(false);

  onMount(() => {
    const mediaQuery = window.matchMedia("(min-width: 768px)");
    isDesktop = mediaQuery.matches;

    const handler = (e: MediaQueryListEvent) => {
      isDesktop = e.matches;
    };

    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  });

  // Close drawer when a problem is selected on mobile
  $effect(() => {
    if (problemId) {
      isDrawerOpen = false;
    }
  });
</script>

{#snippet listSnippet()}
  {#if data.problems}
    <ProblemList
      {sheetId}
      {problemId}
      {collectionId}
      problems={data.problems}
    />
  {/if}
{/snippet}

{#snippet detailSnippet()}
  {#if problem}
    {#key problem.id}
      <ProblemDetail {problem} />
    {/key}
  {:else}
    <div class="flex items-center justify-center h-full text-muted-foreground">
      Select a problem to view details
    </div>
  {/if}
{/snippet}

<div class="h-screen overflow-hidden flex flex-col">
  {#if !isDesktop}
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
            {@render listSnippet()}
          </div>
        </Drawer.Content>
      </Drawer.Root>
      <h1 class="ml-2 font-semibold text-sm truncate">
        {problem ? "Problem Details" : "Select a Problem"}
      </h1>
    </header>
  {/if}

  <main class="flex-1 overflow-hidden">
    <Resizable.PaneGroup direction="horizontal">
      {#if isDesktop}
        <Resizable.Pane defaultSize={20} minSize={20}>
          {@render listSnippet()}
        </Resizable.Pane>
        <Resizable.Handle />
      {/if}

      <Resizable.Pane defaultSize={isDesktop ? 80 : 100}>
        {@render detailSnippet()}
      </Resizable.Pane>
    </Resizable.PaneGroup>
  </main>
</div>
