<script lang="ts">
  import Card from "./card.svelte";
  import UploadCard from "./upload-card.svelte";
  import type { Sheet } from "$lib/server/db/schema";

  let {
    collectionPath,
    sheets,
    uploading,
    onUpload,
    onRename,
    onDelete,
    onMove,
  } = $props<{
    collectionPath: string;
    sheets: Sheet[];
    uploading: boolean;
    onUpload: (files: File[]) => void | Promise<void>;
    onRename: (sheet: Sheet) => void;
    onDelete: (sheet: Sheet) => void;
    onMove: (sheet: Sheet) => void;
  }>();

  let fileInput: HTMLInputElement | undefined;

  async function onFileChange(event: Event) {
    const target = event.target as HTMLInputElement;

    if (!target.files || target.files.length === 0) {
      return;
    }

    try {
      await onUpload(Array.from(target.files));
    } finally {
      target.value = "";
    }
  }
</script>

<div class="flex flex-wrap gap-3 sm:gap-4">
  <UploadCard {uploading} onClick={() => fileInput?.click()} />
  {#each sheets as sheet (sheet.id)}
    <Card
      {sheet}
      {collectionPath}
      onRename={() => onRename(sheet)}
      onDelete={() => onDelete(sheet)}
      onMove={() => onMove(sheet)}
    />
  {/each}
</div>

<input
  bind:this={fileInput}
  type="file"
  multiple
  class="hidden"
  onchange={(event) => onFileChange(event)}
  accept=".pdf,image/*"
/>
