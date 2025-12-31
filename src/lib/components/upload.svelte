<script lang="ts">
  import { appState, type Node } from "$lib/state.svelte";
  import TreeItem from "./TreeItem.svelte";
  import ScrollArea from "$lib/components/ui/scroll-area/scroll-area.svelte";
  import { FilePlus } from "@lucide/svelte";
  import { dndzone, type DndEvent } from "svelte-dnd-action";

  // Local state for smooth drag-and-drop animations
  // eslint-disable-next-line svelte/prefer-writable-derived
  let items = $state<Node[]>([]);

  // Keep local items in sync with global state
  $effect(() => {
    items = appState.nodes.filter((n) => n.parentId === null);
  });

  function handleDnd(e: CustomEvent<DndEvent<Node>>) {
    items = e.detail.items;
    if (e.type === "finalize") {
      appState.moveNodes(items.map((i) => ({ id: i.id, parentId: null })));
    }
  }

  function transformDraggedElement(el?: HTMLElement) {
    if (!el) return;
    const container = el.querySelector(".children-container");
    if (container instanceof HTMLElement) container.style.display = "none";
  }
</script>

<div class="flex h-full flex-col overflow-hidden">
  <ScrollArea orientation="both" class="h-full w-full">
    {#if items.length > 0}
      <div
        class="flex min-w-max flex-col gap-0.5 p-2"
        use:dndzone={{
          items,
          type: "tree-item",
          flipDurationMs: 200,
          transformDraggedElement,
          dropTargetStyle: {},
        }}
        onconsider={handleDnd}
        onfinalize={handleDnd}
      >
        {#each items as node (node.id)}
          <TreeItem {node} />
        {/each}
      </div>
    {:else if appState.isInitialized}
      <div
        class="flex h-full flex-col items-center justify-center p-8 text-center"
      >
        <div
          class="bg-muted mb-4 flex h-12 w-12 items-center justify-center rounded-full text-muted-foreground"
        >
          <FilePlus class="size-6" />
        </div>
        <p class="text-sm font-medium">Empty workspace</p>
        <p class="text-muted-foreground mt-1 text-xs">
          Drop files or create folders to get started.
        </p>
      </div>
    {/if}
  </ScrollArea>
</div>
