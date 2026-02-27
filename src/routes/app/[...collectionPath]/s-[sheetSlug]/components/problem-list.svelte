<script lang="ts">
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import {
    SHEET_STATE,
    type SheetState,
  } from "$lib/features/sheets/sheet-state";
  import { ChevronDown, ChevronRight } from "@lucide/svelte";
  import ProblemListItem from "./problem-list-item.svelte";

  type Problem = {
    id: string;
    title: string;
  };

  type ListGroup = {
    key: string;
    label: string;
    items: Problem[];
    pendingCount: number;
  };

  let {
    listGroups,
    sheetState,
    groupSkeletonRows,
    sheetHref,
    problemId,
    isGroupCollapsed,
    toggleGroup,
    onItemClick,
  } = $props<{
    listGroups: ListGroup[];
    sheetState: SheetState | null;
    groupSkeletonRows: number[];
    sheetHref: string;
    problemId: string;
    isGroupCollapsed: (groupKey: string) => boolean;
    toggleGroup: (groupKey: string) => void;
    onItemClick: () => void;
  }>();
</script>

<div class="flex h-full flex-col">
  <ScrollArea class="flex-1">
    <div class="divide-y border-b">
      {#each listGroups as group (group.key)}
        <button
          type="button"
          onclick={() => toggleGroup(group.key)}
          class="flex w-full items-center gap-2 border-t bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/60"
        >
          {#if isGroupCollapsed(group.key)}
            <ChevronRight class="h-3 w-3 shrink-0" />
          {:else}
            <ChevronDown class="h-3 w-3 shrink-0" />
          {/if}
          <span class="truncate text-left">{group.label}</span>
          <span class="ml-auto shrink-0 text-[10px]">
            {group.items.length > 0 ? group.items.length : group.pendingCount}
          </span>
        </button>

        {#if !isGroupCollapsed(group.key)}
          {#if group.items.length > 0}
            {#each group.items as problem (problem.id)}
              <ProblemListItem
                href={`${sheetHref}/p-${problem.id}`}
                title={problem.title}
                active={problemId === problem.id}
                onClick={onItemClick}
              />
            {/each}
          {:else if sheetState === SHEET_STATE.PROCESSING}
            {#each groupSkeletonRows as i (i)}
              <div class="px-4 py-3">
                <div
                  class="h-4 w-full animate-pulse rounded bg-muted"
                  style="animation-delay: {i * 120}ms"
                ></div>
              </div>
            {/each}
          {/if}
        {/if}
      {/each}
    </div>
  </ScrollArea>
</div>


