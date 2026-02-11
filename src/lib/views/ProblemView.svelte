<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable";
  import * as Drawer from "$lib/components/ui/drawer";
  import { Button } from "$lib/components/ui/button";
  import ProblemList from "$lib/problems/List.svelte";
  import ProblemDetail from "$lib/problems/Detail.svelte";
  import type { Problem } from "$lib/server/db/schema";
  import { List } from "@lucide/svelte";
  import { createMediaQuery } from "$lib/utils/media";
  import { getCollectionBySlug } from "@/collections/api.remote";
  import { getSheetBySlug } from "@/sheets/api.remote";
  import { getProblemsForSheet } from "@/problems/api.remote";

  const { collectionSlug, sheetSlug, problemId } = $props<{
    collectionSlug: string | undefined;
    sheetSlug: string;
    problemId: string | undefined;
  }>();

  const collection = $derived(await getCollectionBySlug(collectionSlug));
  const sheet = $derived(
    await getSheetBySlug({
      collectionId: collection.id,
      sheetSlug: sheetSlug,
    }),
  );
  const problems = $derived(sheet ? await getProblemsForSheet(sheet.id) : []);
  const problem = $derived(problems?.find((p: Problem) => p.id === problemId));

  let isDrawerOpen = $state(false);

  const desktopQuery = createMediaQuery("(min-width: 768px)");
  let isDesktop = $state(desktopQuery.matches);
  $effect(() => desktopQuery.subscribe((matches) => (isDesktop = matches)));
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
