<script lang="ts">
  import {
    ChevronRight,
    ChevronDown,
    Folder,
    FileText,
    CircleQuestionMark,
    X,
    Upload,
    GripVertical,
  } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import { uploadState, type Node } from "$lib/state.svelte";
  import { cn } from "$lib/utils";
  import { displaySize } from "@/components/ui/file-drop-zone";
  import TreeItem from "./TreeItem.svelte";
  import { dndzone, type DndEvent } from "svelte-dnd-action";

  let { node, depth = 0 }: { node: Node; depth?: number } = $props();

  let isOpen = $state(false);
  let fileInput = $state<HTMLInputElement>();

  // eslint-disable-next-line svelte/prefer-writable-derived
  let children = $state<Node[]>([]);

  $effect(() => {
    children = uploadState.nodes
      .filter((n) => n.parentId === node.id)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  });

  const select = (e?: MouseEvent | KeyboardEvent) => {
    e?.stopPropagation();
    uploadState.selectedNodeId = node.id;
  };

  const toggleExpand = (e?: MouseEvent | KeyboardEvent) => {
    e?.stopPropagation();
    if (node.type !== "exercise") {
      isOpen = !isOpen;
    }
  };

  const removeNode = (e: MouseEvent) => {
    e.stopPropagation();
    uploadState.remove(node.id);
  };

  const handleFileSelect = async (e: Event) => {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      await uploadState.upload(Array.from(target.files), node.id);
      target.value = "";
      isOpen = true;
    }
  };

  let dragOverTimer: ReturnType<typeof setTimeout> | undefined;

  function handleDndConsider(e: CustomEvent<DndEvent<Node>>) {
    children = e.detail.items;
  }

  function handleDndFinalize(e: CustomEvent<DndEvent<Node>>) {
    const { items } = e.detail;
    children = items;

    // Update the parentId and sortOrder for all items in this container
    const updates = items.map((item, index) => ({
      id: item.id,
      sortOrder: index,
      parentId: node.id,
    }));

    uploadState.updateNodesOrder(updates);
  }

  const flipDurationMs = 200;

  import { onDestroy } from "svelte";
  onDestroy(() => {
    if (dragOverTimer) clearTimeout(dragOverTimer);
  });
</script>

<div class="flex flex-col">
  <div
    class={cn(
      "hover:bg-accent group flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
      depth > 0 && "ml-4 border-l pl-4",
      uploadState.selectedNodeId === node.id &&
        "bg-accent text-accent-foreground",
    )}
    onclick={(e) => select(e)}
    onpointerenter={() => {
      if (node.type === "directory" && !isOpen) {
        // Check if an item is currently being dragged
        const isDragging = document.querySelector('[aria-grabbed="true"]');
        if (isDragging) {
          dragOverTimer = setTimeout(() => {
            isOpen = true;
          }, 600);
        }
      }
    }}
    onpointerleave={() => {
      if (dragOverTimer) {
        clearTimeout(dragOverTimer);
        dragOverTimer = undefined;
      }
    }}
    role="treeitem"
    aria-expanded={isOpen}
    aria-selected={false}
    tabindex="0"
    onkeydown={(e) => e.key === "Enter" && select(e)}
  >
    <div
      class="text-muted-foreground cursor-grab opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
      role="button"
      tabindex="0"
      aria-label="Drag handle"
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => e.key === "Enter" && e.stopPropagation()}
    >
      <GripVertical class="size-4" />
    </div>

    <div
      class="text-muted-foreground hover:bg-muted/50 flex size-4 items-center justify-center rounded-sm transition-colors"
      role="button"
      tabindex="0"
      onclick={toggleExpand}
      onkeydown={(e) => e.key === "Enter" && toggleExpand(e)}
    >
      {#if node.type !== "exercise" && (children.length > 0 || node.type === "directory")}
        {#if isOpen}
          <ChevronDown class="size-4" />
        {:else}
          <ChevronRight class="size-4" />
        {/if}
      {/if}
    </div>

    <div
      class={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-sm",
        node.type === "directory" && "text-blue-500",
        node.type === "file" && "text-muted-foreground",
        node.type === "exercise" && "text-orange-500",
      )}
    >
      {#if node.type === "directory"}
        <Folder class="size-4" />
      {:else if node.type === "file"}
        <FileText class="size-4" />
      {:else if node.type === "exercise"}
        <CircleQuestionMark class="size-4" />
      {/if}
    </div>

    <div class="flex flex-1 flex-col overflow-hidden">
      <span class="truncate text-sm font-medium">{node.name}</span>
      {#if node.type === "file" && node.size}
        <span class="text-muted-foreground text-[10px]"
          >{displaySize(node.size)}</span
        >
      {/if}
    </div>

    <div
      class="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100"
    >
      {#if node.type === "directory"}
        <input
          bind:this={fileInput}
          type="file"
          class="hidden"
          multiple
          onchange={handleFileSelect}
        />
        <Button
          variant="ghost"
          size="icon"
          class="size-6"
          onclick={(e) => {
            e.stopPropagation();
            fileInput?.click();
          }}
          title="Upload to folder"
        >
          <Upload class="size-3" />
        </Button>
      {/if}

      <Button
        variant="ghost"
        size="icon"
        class="size-6 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onclick={removeNode}
      >
        <X class="size-3" />
      </Button>
    </div>
  </div>

  {#if isOpen && node.type !== "exercise"}
    <div
      class="flex flex-col min-h-8 gap-1 pb-6 transition-colors"
      role="group"
      use:dndzone={{
        items: children,
        flipDurationMs,
        type: "tree-item",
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
      {#each children as child (child.id)}
        <div class="outline-none">
          <TreeItem node={child} depth={depth + 1} />
        </div>
      {/each}
    </div>
  {/if}
</div>
