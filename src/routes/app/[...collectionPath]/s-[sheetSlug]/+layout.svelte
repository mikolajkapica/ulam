<script lang="ts">
  import { getProblemTitlesByPath } from "$lib/features/problems/api.remote";
  import { page } from "$app/state";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import * as Drawer from "$lib/components/ui/drawer";
  import * as Resizable from "$lib/components/ui/resizable";
  import { Button } from "$lib/components/ui/button";
  import { SHEET_STATE } from "$lib/features/sheets/sheet-state";
  import { ChevronLeft, FileText, ListTree } from "@lucide/svelte";
  import ProblemList from "./components/problem-list.svelte";
  import { getSheetUploads } from "$lib/features/sheets/api.remote";
  import { getSheetByPath } from "$lib/features/collections/api.remote";

  const { children } = $props();

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived.by(() => {
    const slug = page.params.sheetSlug;
    if (!slug) {
      throw new Error("Missing sheet slug in URL parameters");
    }
    return slug;
  });
  const problemId = $derived(page.params.problemId ?? null);

  // TODO Create a merged request for titles (grouped) and sheet info
  const problemTitles = $derived(
    await getProblemTitlesByPath({ collectionPath, sheetSlug }),
  );
  const sheetRequest = $derived(getSheetByPath({ collectionPath, sheetSlug }));
  const sheet = $derived(await sheetRequest);
  // TODO - we won't need this once we have this grouped server-side
  const uploads = $derived(await getSheetUploads({ sheetId: sheet.id }));

  usePollingRefresh({
    shouldPoll: () => sheet.state === SHEET_STATE.PROCESSING,
    refresh: () => sheetRequest.refresh(),
    interval: 1500,
  });

  // TODO - move this server-side
  const groupedProblems = $derived.by(() => {
    const grouped: Record<
      string,
      {
        key: string;
        label: string;
        items: { id: string; title: string }[];
        pending: boolean;
      }
    > = {};

    for (const problem of problemTitles.problems) {
      const key = problem.sourceFileName;
      const existing = grouped[key];
      if (existing) {
        existing.items.push(problem);
      } else {
        grouped[key] = { key, label: key, pending: false, items: [problem] };
      }
    }

    for (const upload of uploads) {
      const key = upload.fileName;
      if (!grouped[key]) {
        grouped[key] = { key, label: key, pending: true, items: [] };
      }
    }

    return Object.values(grouped);
  });

  // Navigation URLs
  const collectionHref = $derived(
    collectionPath ? `/app/${collectionPath}` : "/app",
  );
  const sheetHref = $derived(`${collectionHref}/s-${sheetSlug}`);

  // UI state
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
</script>

<div class="flex min-h-screen flex-col">
  <div class="md:hidden">
    <Drawer.Root
      snapPoints={[1, 1.2]}
      fadeFromIndex={0}
      bind:open={isDrawerOpen}
    >
      <Drawer.Content>
        <div class="h-full overflow-hidden">
          <ProblemList
            listGroups={groupedProblems}
            sheetState={sheet.state}
            {sheetHref}
            activeProblemId={problemId}
            {isGroupCollapsed}
            {toggleGroup}
            onItemClick={() => (isDrawerOpen = false)}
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
        variant={isDrawerOpen ? "secondary" : "default"}
        size="icon"
        class="size-11 rounded-full shadow-none ring-1 ring-border/40"
        onclick={() => (isDrawerOpen = !isDrawerOpen)}
        aria-label={isDrawerOpen ? "Hide problems list" : "Show problems list"}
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
              {sheet.name}
            </a>
          </header>
          <div class="flex-1 overflow-y-auto">
            <ProblemList
              listGroups={groupedProblems}
              sheetState={sheet.state}
              {sheetHref}
              activeProblemId={problemId}
              {isGroupCollapsed}
              {toggleGroup}
              onItemClick={() => {}}
            />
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
