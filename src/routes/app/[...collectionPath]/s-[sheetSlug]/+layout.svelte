<script lang="ts">
  import * as Drawer from "$lib/components/ui/drawer";
  import * as Resizable from "$lib/components/ui/resizable";
  import { getSheetByPath } from "$lib/features/collections/api.remote";
  import { getProblemTitlesForSheet } from "$lib/features/problems/api.remote";
  import { getSheetUploads } from "$lib/features/sheets/api.remote";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import ProblemList from "./components/problem-list.svelte";
  import { Button } from "$lib/components/ui/button";
  import { page } from "$app/state";
  import { ChevronLeft, FileText, ListTree } from "@lucide/svelte";
  import {
    useProblemListGroups,
    type ProblemListItem,
    type ProblemListUpload,
  } from "./runes/use-problem-list-groups.svelte";
  import { useProblemListUi } from "./runes/use-problem-list-ui.svelte";

  const { children } = $props();
  const GROUP_SKELETON_ROWS = [0, 1, 2];

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived.by(() => {
    const slug = page.params.sheetSlug;
    if (!slug) {
      throw new Error("Missing sheet slug in URL parameters");
    }
    return slug;
  });
  const problemId = $derived(page.params.problemId ?? "");

  const sheetRequest = $derived(getSheetByPath({ collectionPath, sheetSlug }));
  const sheet = $derived(await sheetRequest);
  const problemTitlesRequest = $derived(
    sheet ? getProblemTitlesForSheet(sheet.id) : null,
  );
  const problemTitlesData = $derived(
    problemTitlesRequest ? await problemTitlesRequest : null,
  );
  const uploadsRequest = $derived(
    sheet && !problemId ? getSheetUploads({ sheetId: sheet.id }) : null,
  );
  const uploadsData = $derived(uploadsRequest ? await uploadsRequest : null);
  const sheetName = $derived(sheet?.name ?? "Sheet");
  const sheetState = $derived(
    problemTitlesData?.sheetState ?? sheet?.state ?? null,
  );
  const sheetHref = $derived(
    collectionPath
      ? `/app/${collectionPath}/s-${sheetSlug}`
      : `/app/s-${sheetSlug}`,
  );
  const collectionHref = $derived(
    collectionPath ? `/app/${collectionPath}` : "/app",
  );
  const problems = $derived(
    (Array.isArray(problemTitlesData?.problems)
      ? problemTitlesData.problems
      : []) as ProblemListItem[],
  );
  const uploads = $derived(
    (Array.isArray(uploadsData) ? uploadsData : []) as ProblemListUpload[],
  );

  const { listGroups } = useProblemListGroups({
    problems: () => problems,
    uploads: () => uploads,
    sheetState: () => sheetState,
  });
  const { ui, isGroupCollapsed, toggleGroup, closeDrawer } = useProblemListUi();

  let readyWithoutProblemsPollAttempts = $state(0);
  usePollingRefresh({
    shouldPoll: () =>
      sheetState === "processing" ||
      (sheetState === "ready" &&
        problems.length === 0 &&
        uploads.length > 0 &&
        readyWithoutProblemsPollAttempts < 10),
    refresh: () => {
      const isReadyWithoutProblems =
        sheetState === "ready" && problems.length === 0 && uploads.length > 0;
      readyWithoutProblemsPollAttempts = isReadyWithoutProblems
        ? readyWithoutProblemsPollAttempts + 1
        : 0;
      problemTitlesRequest?.refresh();
    },
    interval: 1500,
  });
</script>

{#if sheet}
  <div class="flex h-screen flex-col overflow-hidden">
    <div class="md:hidden">
      <Drawer.Root
        snapPoints={[1, 1.2]}
        fadeFromIndex={0}
        bind:open={ui.isDrawerOpen}
      >
        <Drawer.Content>
          <div class="h-full overflow-hidden">
            <ProblemList
              {listGroups}
              {sheetState}
              groupSkeletonRows={GROUP_SKELETON_ROWS}
              {sheetHref}
              {problemId}
              {isGroupCollapsed}
              {toggleGroup}
              onItemClick={closeDrawer}
            />
          </div>
        </Drawer.Content>
      </Drawer.Root>
    </div>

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
          variant={ui.isDrawerOpen ? "secondary" : "default"}
          size="icon"
          class="size-11 rounded-full shadow-none ring-1 ring-border/40"
          onclick={() => (ui.isDrawerOpen = !ui.isDrawerOpen)}
          aria-label={ui.isDrawerOpen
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

    <div class="flex-1 overflow-hidden" data-vaul-drawer-wrapper>
      <Resizable.PaneGroup direction="horizontal" class="h-full">
        <Resizable.Pane
          class="hidden md:block"
          defaultSize={24}
          minSize={16}
          maxSize={40}
        >
          <aside
            class="hidden h-full flex-col overflow-hidden border-r bg-background md:flex"
          >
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
                {sheetName}
              </a>
            </header>
            <div class="flex-1 overflow-hidden">
              <ProblemList
                {listGroups}
                {sheetState}
                groupSkeletonRows={GROUP_SKELETON_ROWS}
                {sheetHref}
                {problemId}
                {isGroupCollapsed}
                {toggleGroup}
                onItemClick={closeDrawer}
              />
            </div>
          </aside>
        </Resizable.Pane>

        <Resizable.Handle class="hidden w-0 hover:bg-border/80 md:flex" />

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
