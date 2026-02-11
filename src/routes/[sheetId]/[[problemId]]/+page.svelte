<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable";
  import * as Drawer from "$lib/components/ui/drawer";
  import { Button } from "$lib/components/ui/button";
  import ProblemList from "$lib/problems/List.svelte";
  import ProblemDetail from "$lib/problems/Detail.svelte";
  import { page } from "$app/state";
  import type { Problem, Sheet } from "$lib/server/db/schema";
  import { List } from "@lucide/svelte";
  import { createMediaQuery } from "$lib/utils/media";

  const { data } = $props<{
    data: { sheet: Sheet; problems: Problem[]; collectionName: string | null };
  }>();

  const sheetId = $derived(page.params.sheetId!);
  const problemId = $derived(page.params.problemId);
  const collectionName = $derived(data.collectionName);

  const problem = $derived(
    data.problems && problemId
      ? data.problems.find((p: Problem) => p.id === problemId)
      : undefined,
  );

  let isDesktop = $state(true);
  let isDrawerOpen = $state(false);

  $effect(() => {
    const desktopQuery = createMediaQuery("(min-width: 768px)");
    const unsubscribe = desktopQuery.subscribe((matches) => {
      isDesktop = matches;
    });
    return unsubscribe;
  });
</script>

{#if isDesktop}
  <div class="h-screen overflow-hidden flex flex-col">
    <main class="flex-1 overflow-hidden">
      <Resizable.PaneGroup direction="horizontal">
        <Resizable.Pane defaultSize={20} minSize={20}>
          {#if data.problems}
            <ProblemList
              {sheetId}
              {problemId}
              {collectionName}
              problems={data.problems}
            />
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
{:else}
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
            {#if data.problems}
              <ProblemList
                {sheetId}
                {problemId}
                {collectionName}
                problems={data.problems}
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
{/if}
