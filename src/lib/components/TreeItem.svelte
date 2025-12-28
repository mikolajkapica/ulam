<script lang="ts">
  import {
    ChevronRight,
    ChevronDown,
    Folder,
    FileText,
    CircleQuestionMark,
    X,
    Plus,
    Upload,
  } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import { uploadState, type Node } from "$lib/state.svelte";
  import { cn } from "$lib/utils";
  import { displaySize } from "@/components/ui/file-drop-zone";
  import TreeItem from "./TreeItem.svelte";

  let { node, depth = 0 }: { node: Node; depth?: number } = $props();

  let isOpen = $state(false);
  let fileInput = $state<HTMLInputElement>();

  let children = $derived(
    uploadState.nodes.filter((n) => n.parentId === node.id),
  );

  const toggle = () => {
    if (node.type !== "exercise") {
      isOpen = !isOpen;
    }
  };

  const removeNode = (e: MouseEvent) => {
    e.stopPropagation();
    uploadState.remove(node.id);
  };

  const addExercise = async (e: MouseEvent) => {
    e.stopPropagation();
    const exerciseCount = children.filter((c) => c.type === "exercise").length;
    const name = `Exercise ${exerciseCount + 1}`;
    await uploadState.addExercise(name, node.id);
    isOpen = true;
  };

  const handleFileSelect = async (e: Event) => {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      await uploadState.upload(Array.from(target.files), node.id);
      target.value = "";
      isOpen = true;
    }
  };
</script>

<div class="flex flex-col">
  <div
    class={cn(
      "hover:bg-accent group flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
      depth > 0 && "ml-4 border-l pl-4",
    )}
    onclick={toggle}
    role="treeitem"
    aria-expanded={isOpen}
    aria-selected={false}
    tabindex="0"
    onkeydown={(e) => e.key === "Enter" && toggle()}
  >
    <div class="text-muted-foreground flex size-4 items-center justify-center">
      {#if node.type !== "exercise" && children.length > 0}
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

      {#if node.type === "file"}
        <Button
          variant="ghost"
          size="icon"
          class="size-6"
          onclick={addExercise}
          title="Add exercise"
        >
          <Plus class="size-3" />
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

  {#if isOpen && children.length > 0}
    <div class="flex flex-col" role="group">
      {#each children as child (child.id)}
        <TreeItem node={child} depth={depth + 1} />
      {/each}
    </div>
  {/if}
</div>
