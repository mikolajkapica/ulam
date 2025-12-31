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
  import { uploadState, type Node } from "$lib/state.svelte";
  import { cn } from "$lib/utils";
  import TreeItem from "./TreeItem.svelte";
  import { dndzone, type DndEvent } from "svelte-dnd-action";
  import { onDestroy } from "svelte";

  let { node }: { node: Node } = $props();

  let isOpen = $derived(uploadState.isExpanded(node.id));
  let fileInput = $state<HTMLInputElement>();
  let editInput = $state<HTMLInputElement | null>(null);
  let isEditing = $state(false);
  let editName = $state(node.name);

  $effect(() => {
    if (isEditing && editInput) {
      editInput.focus();
      editInput.select();
    }
  });

  // eslint-disable-next-line svelte/prefer-writable-derived
  let children = $state<Node[]>([]);

  $effect(() => {
    children = uploadState.nodes.filter((n) => n.parentId === node.id);
  });

  const select = (e?: MouseEvent | KeyboardEvent) => {
    e?.stopPropagation();
    uploadState.selectedNodeId = node.id;
  };

  const toggleExpand = (e?: MouseEvent | KeyboardEvent) => {
    e?.stopPropagation();
    if (node.type !== "exercise") {
      uploadState.toggleExpanded(node.id);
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
      uploadState.setExpanded(node.id, true);
    }
  };

  let dragOverTimer: ReturnType<typeof setTimeout> | undefined;

  const startEditing = (e: MouseEvent) => {
    e.stopPropagation();
    isEditing = true;
    editName = node.name;
  };

  const handleRename = async () => {
    if (editName.trim() && editName !== node.name) {
      await uploadState.updateNode(node.id, { name: editName.trim() });
    }
    isEditing = false;
  };

  const handleEditKeyDown = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      handleRename();
    } else if (e.key === "Escape") {
      isEditing = false;
    }
  };

  function handleDndConsider(e: CustomEvent<DndEvent<Node>>) {
    const { items } = e.detail;
    // Exercises cannot be moved out of files
    if (node.type === "file") return;
    children = items.filter((item) => item.type !== "exercise");
  }

  function handleDndFinalize(e: CustomEvent<DndEvent<Node>>) {
    const { items } = e.detail;
    if (node.type === "file") return;

    // Filter out exercises to be sure they don't leak into folders
    const validItems = items.filter((item) => item.type !== "exercise");
    children = validItems;

    // Update the parentId for all items in this container
    const updates = validItems.map((item) => ({
      id: item.id,
      parentId: node.id,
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

  onDestroy(() => {
    if (dragOverTimer) clearTimeout(dragOverTimer);
  });
</script>

<div class="flex flex-col">
  <div
    class={cn(
      "hover:bg-accent group flex min-w-max cursor-pointer items-center gap-2 rounded-none px-2 py-1.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
      uploadState.selectedNodeId === node.id &&
        "bg-accent text-accent-foreground",
    )}
    onclick={(e) => select(e)}
    ondblclick={startEditing}
    onpointerenter={() => {
      if (node.type === "directory" && !isOpen) {
        // Check if an item is currently being dragged
        const isDragging = document.querySelector('[aria-grabbed="true"]');
        if (isDragging) {
          dragOverTimer = setTimeout(() => {
            uploadState.setExpanded(node.id, true);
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
    {#if node.type !== "exercise"}
      <div
        class="text-muted-foreground hover:bg-muted/50 flex size-4 items-center justify-center rounded-none"
        role="button"
        tabindex="0"
        onclick={toggleExpand}
        onkeydown={(e) => e.key === "Enter" && toggleExpand(e)}
      >
        {#if children.length > 0 || node.type === "directory"}
          {#if isOpen}
            <ChevronDown class="size-4" />
          {:else}
            <ChevronRight class="size-4" />
          {/if}
        {/if}
      </div>
    {/if}

    <div
      class={cn(
        "flex size-6 shrink-0 items-center justify-center",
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

    <div class="flex flex-1 flex-col">
      {#if isEditing}
        <Input
          bind:ref={editInput}
          bind:value={editName}
          class="h-7 w-full border-none bg-transparent pl-2 text-sm shadow-none focus-visible:ring-0"
          onblur={handleRename}
          onkeydown={handleEditKeyDown}
          onclick={(e) => e.stopPropagation()}
        />
      {:else}
        <span class="whitespace-nowrap text-sm font-medium">{node.name}</span>
      {/if}
    </div>

    <div class="flex gap-1 opacity-0 group-hover:opacity-100">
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
      class="children-container ml-[15px] flex min-w-max flex-col border-l pl-4"
      role="group"
      use:dndzone={{
        items: children,
        flipDurationMs,
        type: node.type === "file" ? "exercises" : "tree-item",
        dragDisabled: node.type === "file",
        transformDraggedElement,
        dropTargetStyle:
          node.type === "file"
            ? { display: "none" }
            : {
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
          <TreeItem node={child} />
        </div>
      {/each}
    </div>
  {/if}
</div>
