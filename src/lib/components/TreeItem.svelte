<script lang="ts">
  import {
    ChevronRight,
    ChevronDown,
    Folder,
    FileText,
    CircleQuestionMark,
  } from "@lucide/svelte";
  import { Input } from "$lib/components/ui/input";
  import { appState, type Node } from "$lib/state.svelte";
  import { cn } from "$lib/utils";
  import TreeItem from "./TreeItem.svelte";
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import { dndzone, type DndEvent } from "svelte-dnd-action";

  let { node }: { node: Node } = $props();

  let isEditing = $state(false);
  let editName = $state("");
  let editInput = $state<HTMLInputElement | null>(null);
  let fileInput = $state<HTMLInputElement>();

  $effect(() => {
    if (!isEditing) {
      editName = node.name;
    }
  });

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

  function handleDragStart(e: DragEvent) {
    if (!e.dataTransfer) return;

    // Use @name as the primary text data for mentions to ensure drop works reliably
    const mentionData = `@${node.name}`;
    e.dataTransfer.setData("text/plain", mentionData);
    e.dataTransfer.setData("application/x-ulam-node-id", node.id);
    e.dataTransfer.effectAllowed = "all";
  }
</script>

<div class="flex flex-col">
  <ContextMenu.Root>
    <ContextMenu.Trigger
      class={cn(
        "hover:bg-accent group flex min-w-max cursor-grab items-center gap-2 rounded-none px-2 py-1.5 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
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
      tabindex={0}
      onkeydown={(e) => e.key === "Enter" && appState.select(node.id)}
    >
      <div class="flex flex-1 items-center gap-2" role="presentation">
        <!-- Toggle Icon -->
        {#if node.type !== "exercise" && (children.length > 0 || node.type === "directory")}
          <div
            class="text-muted-foreground flex size-4 items-center justify-center"
            role="button"
            tabindex="0"
            onmousedown={(e) => e.stopPropagation()}
            onpointerdown={(e) => e.stopPropagation()}
            onclick={(e) => {
              e.stopPropagation();
              if (node.type !== "exercise") appState.toggleExpand(node.id);
            }}
            onkeydown={(e) =>
              e.key === "Enter" && appState.toggleExpand(node.id)}
          >
            {#if isOpen}
              <ChevronDown class="size-4" />
            {:else}
              <ChevronRight class="size-4" />
            {/if}
          </div>
        {/if}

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
            <span
              role="presentation"
              class="cursor-grab truncate text-sm font-medium"
              draggable="true"
              ondragstart={(e) => {
                e.stopPropagation();
                handleDragStart(e);
              }}
              onmousedown={(e) => e.button === 0 && e.stopPropagation()}
              onpointerdown={(e) => e.button === 0 && e.stopPropagation()}
            >
              {node.name}
            </span>
          {/if}
        </div>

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
        {/if}
      </div>
    </ContextMenu.Trigger>
    <ContextMenu.Content>
      <ContextMenu.Item onclick={() => (isEditing = true)}>
        Rename
      </ContextMenu.Item>
      {#if node.type === "directory"}
        <ContextMenu.Item onclick={() => fileInput?.click()}>
          Upload files...
        </ContextMenu.Item>
      {/if}
      <ContextMenu.Separator />
      <ContextMenu.Item
        class="text-destructive focus:text-destructive"
        onclick={() => appState.deleteNode(node.id)}
      >
        Delete
      </ContextMenu.Item>
    </ContextMenu.Content>
  </ContextMenu.Root>

  <!-- Children -->
  {#if isOpen && node.type !== "exercise"}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      class="children-container ml-4.5 flex min-h-8 min-w-max flex-col border-l"
      role="group"
      onmousedown={(e) => e.stopPropagation()}
      onpointerdown={(e) => e.stopPropagation()}
      use:dndzone={{
        items: dndItems,
        type: node.type === "file" ? "exercises" : "tree-item",
        flipDurationMs: 200,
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
