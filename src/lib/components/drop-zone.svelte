<script lang="ts">
  import { cn } from "$lib/utils";
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  type DropZoneProps = Omit<
    HTMLAttributes<HTMLDivElement>,
    "children" | "ondragover" | "ondragenter" | "ondragleave" | "ondrop"
  > & {
    onUpload: (files: File[]) => Promise<void> | void;
    children: Snippet;
    class?: string;
    overlayText?: string;
    disabled?: boolean;
  };

  let {
    onUpload,
    children,
    class: className = "",
    overlayText = "Drop to upload",
    disabled = false,
    ...restProps
  }: DropZoneProps = $props();

  let isDragging = $state(false);
  let dragDepth = $state(0);
  const FILE_DRAG_TYPE = "Files";

  function getFileTransfer(event: DragEvent): DataTransfer | null {
    const transfer = event.dataTransfer;
    if (!transfer) {
      return null;
    }

    return Array.from(transfer.types).includes(FILE_DRAG_TYPE)
      ? transfer
      : null;
  }

  function resetDragState() {
    isDragging = false;
    dragDepth = 0;
  }

  function handleDragEnter(e: DragEvent) {
    const transfer = getFileTransfer(e);
    if (!transfer) {
      return;
    }

    e.preventDefault();

    if (disabled) {
      return;
    }

    dragDepth += 1;
    isDragging = true;
  }

  function handleDragOver(e: DragEvent) {
    const transfer = getFileTransfer(e);
    if (!transfer) {
      return;
    }

    e.preventDefault();

    if (disabled) {
      return;
    }

    transfer.dropEffect = "copy";
  }

  function handleDragLeave(e: DragEvent) {
    const transfer = getFileTransfer(e);
    if (!transfer) {
      return;
    }

    e.preventDefault();

    if (disabled) {
      return;
    }

    dragDepth = Math.max(0, dragDepth - 1);
    isDragging = dragDepth > 0;
  }

  async function handleDrop(e: DragEvent) {
    const transfer = getFileTransfer(e);
    if (!transfer) {
      resetDragState();
      return;
    }

    e.preventDefault();
    resetDragState();

    if (disabled) {
      return;
    }

    const files = Array.from(transfer.files);
    if (files.length > 0) {
      await onUpload(files);
    }
  }
</script>

<svelte:window ondragend={resetDragState} ondrop={resetDragState} />

<div
  class={cn(className)}
  ondragenter={handleDragEnter}
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
  role="region"
  aria-label="File drop zone"
  {...restProps}
>
  {#if isDragging}
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-xs"
      role="presentation"
      aria-hidden="true"
    >
      <p class="text-2xl font-medium text-foreground pointer-events-none">
        {overlayText}
      </p>
    </div>
  {/if}

  {@render children()}
</div>
