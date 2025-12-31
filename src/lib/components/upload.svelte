<script lang="ts">
  import { onMount } from "svelte";
  import { uploadState, type Node } from "$lib/state.svelte";
  import TreeItem from "./TreeItem.svelte";
  import ScrollArea from "$lib/components/ui/scroll-area/scroll-area.svelte";
  import { FilePlus } from "@lucide/svelte";
  import { dndzone, type DndEvent } from "svelte-dnd-action";

  let isMounted = $state(false);

  onMount(async () => {
    isMounted = true;
    if (uploadState.isInitializing) {
      await uploadState.init();
    }
  });

  // Filter root nodes (those without parents)
  // eslint-disable-next-line svelte/prefer-writable-derived
  let rootNodes = $state<Node[]>([]);

  $effect(() => {
    rootNodes = uploadState.nodes.filter((n) => n.parentId === null);
  });

  function handleDndConsider(e: CustomEvent<DndEvent<Node>>) {
    const { items } = e.detail;
    // Exercises cannot be moved to root level
    rootNodes = items.filter((item) => item.type !== "exercise");
  }

  function handleDndFinalize(e: CustomEvent<DndEvent<Node>>) {
    const { items } = e.detail;
    // Exercises cannot be moved to root level
    const validItems = items.filter((item) => item.type !== "exercise");
    rootNodes = validItems;
    const updates = validItems.map((item) => ({
      id: item.id,
      parentId: null,
    }));
    uploadState.updateNodesOrder(updates);
  }

  const flipDurationMs = 200;

  const transformDraggedElement = (el?: HTMLElement) => {
    if (!el) return;
    const container = el.querySelector(".children-container");
    if (container instanceof HTMLElement) {
      container.style.display = "none";
    }
  };
</script>

<div class="flex h-full flex-col overflow-hidden">
  {#if isMounted}
    <ScrollArea orientation="both" class="h-full w-full">
      {#if rootNodes.length > 0}
        <div
          class="flex min-w-max flex-col gap-1 pb-4 transition-colors"
          use:dndzone={{
            items: rootNodes,
            flipDurationMs,
            type: "tree-item",
            transformDraggedElement,
            dropTargetStyle: {
              outline: "2px dashed hsl(var(--primary))",
              outlineOffset: "-2px",
              borderRadius: "4px",
              backgroundColor: "hsla(var(--primary), 0.05)",
            },
          }}
          onconsider={handleDndConsider}
          onfinalize={handleDndFinalize}
        >
          {#each rootNodes as node (node.id)}
            <div class="outline-none">
              <TreeItem {node} />
            </div>
          {/each}
        </div>
      {:else}
        <div
          class="flex h-full flex-col items-center justify-center p-8 text-center"
        >
          <div
            class="bg-muted mb-4 flex h-12 w-12 items-center justify-center rounded-full"
          >
            <FilePlus class="h-6 w-6 text-muted-foreground" />
          </div>
          <p class="text-sm font-medium">No files uploaded yet</p>
          <p class="text-muted-foreground mt-1 text-xs">
            Drag and drop files or click the plus icon to get started.
          </p>
        </div>
      {/if}
    </ScrollArea>
  {/if}
</div>
