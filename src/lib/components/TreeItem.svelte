<script lang="ts">
  import {
    ChevronRight,
    ChevronDown,
    Folder,
    FileText,
    CircleQuestionMark,
    X,
    Upload,
  } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { appState, type Node } from "$lib/state.svelte";
  import { cn } from "$lib/utils";
  import TreeItem from "./TreeItem.svelte";
  import { dndzone, type DndEvent } from "svelte-dnd-action";

  let { node }: { node: Node } = $props();

  let isEditing = $state(false);
  let editName = $state(node.name);
  let editInput = $state<HTMLInputElement | null>(null);
  let fileInput = $state<HTMLInputElement>();

  let isOpen = $derived(appState.expandedIds.has(node.id));
  let children = $derived(appState.nodes.filter((n) => n.parentId === node.id));
  // eslint-disable-next-line svelte/prefer-writable-derived
  let dndItems = $state<Node[]>([]);
  let isSelected = $derived(appState.selectedId === node.id);

  $effect(() => {
    dndItems = children;
  });

  $effect(() => {
    if (isEditing) {
      editInput?.focus();
      editInput?.select();
    }
  });

  async function handleRename() {
    if (editName.trim() && editName !== node.name) {
      await appState.updateNode(node.id, { name: editName.trim() });
    }
    isEditing = false;
  }

  function handleDnd(e: CustomEvent<DndEvent<Node>>) {
    const { items } = e.detail;
    dndItems = items;
    if (e.type === "finalize") {
      appState.moveNodes(
        items.map((item) => ({ id: item.id, parentId: node.id })),
      );
    }
  }

  const transformDraggedElement = (el?: HTMLElement) => {
    if (!el) return;
    const container = el.querySelector(".children-container");
    if (container instanceof HTMLElement) container.style.display = "none";
  };
</script>

<div class="flex flex-col">
  <div
    class={cn(
      "hover:bg-accent group flex min-w-max cursor-pointer items-center gap-2 rounded-none px-2 py-1.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
      isSelected && "bg-accent text-accent-foreground",
    )}
    onclick={(e) => {
      e.stopPropagation();
      appState.select(node.id);
    }}
    ondblclick={(e) => {
      e.stopPropagation();
      isEditing = true;
    }}
    role="treeitem"
    aria-expanded={isOpen}
    aria-selected={isSelected}
    tabindex="0"
    onkeydown={(e) => e.key === "Enter" && appState.select(node.id)}
  >
    <!-- Toggle Icon -->
    <div
      class="text-muted-foreground flex size-4 items-center justify-center"
      role="button"
      tabindex="0"
      onclick={(e) => {
        e.stopPropagation();
        if (node.type !== "exercise") appState.toggleExpand(node.id);
      }}
      onkeydown={(e) => e.key === "Enter" && appState.toggleExpand(node.id)}
    >
      {#if node.type !== "exercise" && children.length > 0}
        {#if isOpen}
          <ChevronDown class="size-4" />
        {:else}
          <ChevronRight class="size-4" />
        {/if}
      {/if}
    </div>

    <!-- Type Icon -->
    <div
      class={cn(
        "flex size-4 shrink-0 items-center justify-center",
        node.type === "directory" && "text-blue-500",
        node.type === "file" && "text-muted-foreground",
        node.type === "exercise" && "text-orange-500",
      )}
    >
      {#if node.type === "directory"}
        <Folder class="size-4" />
      {:else if node.type === "file"}
        <FileText class="size-4" />
      {:else}
        <CircleQuestionMark class="size-4" />
      {/if}
    </div>

    <!-- Name / Input -->
    <div class="flex flex-1 flex-col">
      {#if isEditing}
        <Input
          bind:ref={editInput}
          bind:value={editName}
          class="h-6 w-full border-none bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
          onblur={handleRename}
          onkeydown={(e) => {
            if (e.key === "Enter") handleRename();
            if (e.key === "Escape") isEditing = false;
          }}
          onclick={(e) => e.stopPropagation()}
        />
      {:else}
        <span class="truncate text-sm font-medium">{node.name}</span>
      {/if}
    </div>

    <!-- Actions -->
    <div class="flex gap-1 opacity-0 group-hover:opacity-100">
      {#if node.type === "directory"}
        <input
          bind:this={fileInput}
          type="file"
          class="hidden"
          multiple
          onchange={async (e) => {
            const files = (e.target as HTMLInputElement).files;
            if (files) {
              await appState.upload(Array.from(files), node.id);
              appState.setExpanded(node.id, true);
            }
          }}
        />
        <Button
          variant="ghost"
          size="icon"
          class="size-6"
          onclick={(e) => {
            e.stopPropagation();
            fileInput?.click();
          }}
        >
          <Upload class="size-3" />
        </Button>
      {/if}

      <Button
        variant="ghost"
        size="icon"
        class="size-6 text-destructive hover:bg-destructive/10"
        onclick={(e) => {
          e.stopPropagation();
          appState.deleteNode(node.id);
        }}
      >
        <X class="size-3" />
      </Button>
    </div>
  </div>

  <!-- Children -->
  {#if isOpen && node.type !== "exercise"}
    <div
      class="children-container ml-[18px] flex min-w-max flex-col border-l pl-2"
      role="group"
      use:dndzone={{
        items: dndItems,
        type: node.type === "file" ? "exercises" : "tree-item",
        dragDisabled: node.type === "file",
        transformDraggedElement,
        dropTargetStyle: {},
      }}
      onconsider={handleDnd}
      onfinalize={handleDnd}
    >
      {#each dndItems as child (child.id)}
        <TreeItem node={child} />
      {/each}
    </div>
  {/if}
</div>
