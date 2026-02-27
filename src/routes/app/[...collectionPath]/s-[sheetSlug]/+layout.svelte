<script lang="ts">
  import * as Drawer from "$lib/components/ui/drawer";
  import * as Resizable from "$lib/components/ui/resizable";
  import { getSheetByPath } from "$lib/features/collections/api.remote";
  import { getProblemTitlesForSheet } from "$lib/features/problems/api.remote";
  import { getSheetUploads } from "$lib/features/sheets/api.remote";
  import ProblemList from "./components/problem-list.svelte";
  import { Button } from "$lib/components/ui/button";
  import { page } from "$app/state";
  import { ChevronLeft, FileText, ListTree } from "@lucide/svelte";
  import {
    useProblemListGroups,
    type ProblemListItem,
    type ProblemListUpload,
  } from "./runes/use-problem-list-groups.svelte";
  import {
    SHEET_STATE,
    type SheetState,
  } from "$lib/features/sheets/sheet-state";
  import { useProblemListPolling } from "./runes/use-problem-list-polling.svelte";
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
  const uploadsRequest = $derived(
    sheet && !problemId ? getSheetUploads({ sheetId: sheet.id }) : [],
  );
  const listDataPromise = $derived.by(async () => {
    const [titlesData, uploadsData] = await Promise.all([
      problemTitlesRequest ?? null,
      uploadsRequest,
    ]);

    return {
      problemTitlesData: titlesData,
      uploads: (Array.isArray(uploadsData)
        ? uploadsData
        : []) as ProblemListUpload[],
    };
  });
  const listData = $derived(await listDataPromise);
  const problemTitlesData = $derived(listData?.problemTitlesData ?? null);
  const sheetName = $derived(sheet?.name ?? "Sheet");
  function isSheetState(value: unknown): value is SheetState {
    return (
      typeof value === "string" &&
      (Object.values(SHEET_STATE) as readonly string[]).includes(value)
    );
  }
  const sheetState = $derived.by(() => {
    const rawState = problemTitlesData?.sheetState ?? sheet?.state ?? null;
    return isSheetState(rawState) ? rawState : null;
  });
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
  const uploads = $derived((listData?.uploads ?? []) as ProblemListUpload[]);

  const { listGroups } = useProblemListGroups({
    problems: () => problems ?? [],
    uploads: () => uploads ?? [],
    sheetState: () => sheetState,
  });
  const { ui, isGroupCollapsed, toggleGroup, closeDrawer } = useProblemListUi();

  useProblemListPolling({
    sheetState: () => sheetState,
    problemCount: () => problems?.length ?? 0,
    uploadCount: () => uploads?.length ?? 0,
    problemTitlesRequest: () => problemTitlesRequest,
  });

  const problemListProps = $derived({
    listGroups,
    sheetState,
    groupSkeletonRows: GROUP_SKELETON_ROWS,
    sheetHref,
    problemId,
    isGroupCollapsed,
    toggleGroup,
  });
</script>

<div class="flex min-h-screen flex-col">
  <div class="md:hidden">
    <Drawer.Root
      snapPoints={[1, 1.2]}
      fadeFromIndex={0}
      bind:open={ui.isDrawerOpen}
    >
      <Drawer.Content>
        <div class="h-full overflow-hidden">
          <ProblemList {...problemListProps} onItemClick={closeDrawer} />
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
              {sheetName}
            </a>
          </header>
          <div class="flex-1 overflow-y-auto">
            <ProblemList {...problemListProps} onItemClick={closeDrawer} />
          </div>
        </aside>
      </Resizable.Pane>

      <Resizable.Handle class="hidden w-0 hover:bg-border/80 md:flex" />

      <Resizable.Pane defaultSize={76} minSize={40}>
        <main>
          {#key problemId}
            {@render children()}
          {/key}
        </main>
      </Resizable.Pane>
    </Resizable.PaneGroup>
  </div>
</div>
