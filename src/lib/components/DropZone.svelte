<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    onUpload,
    children,
    class: className = "",
  }: {
    onUpload: (files: File[]) => Promise<void> | void;
    children: Snippet;
    class?: string;
  } = $props();

  let isDragging = $state(false);

  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    isDragging = true;
  }

  function handleDragLeave() {
    isDragging = false;
  }

  async function handleDrop(e: DragEvent) {
    e.preventDefault();
    isDragging = false;
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      await onUpload(Array.from(e.dataTransfer.files));
    }
  }
</script>

<div
  class="relative {className}"
  ondragover={handleDragOver}
  role="region"
  aria-label="File drop zone"
>
  {#if isDragging}
    <div
      class="absolute inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-sm"
      ondragover={(e) => e.preventDefault()}
      ondragleave={handleDragLeave}
      ondrop={handleDrop}
      role="presentation"
    >
      <p class="text-2xl font-medium pointer-events-none">Drop to upload</p>
    </div>
  {/if}

  {@render children()}
</div>
