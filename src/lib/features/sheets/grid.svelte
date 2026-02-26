<script lang="ts">
  import Card from "./card.svelte";
  import UploadCard from "./upload-card.svelte";
  import * as ContextMenu from "$lib/components/ui/context-menu";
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

  function getSheetHref(sheet: Sheet) {
    return collectionPath
      ? `/app/${collectionPath}/s-${sheet.slug}`
      : `/app/s-${sheet.slug}`;
  }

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
    <a href={getSheetHref(sheet)} class="block w-36 sm:w-40">
      <ContextMenu.Root>
        <ContextMenu.Trigger class="contents">
          <Card {sheet} />
        </ContextMenu.Trigger>
        <ContextMenu.Content class="w-48">
          <ContextMenu.Item onclick={() => onRename(sheet)}>
            Rename
          </ContextMenu.Item>
          <ContextMenu.Item onclick={() => onMove(sheet)}>
            Move to collection
          </ContextMenu.Item>
          <ContextMenu.Item onclick={() => onDelete(sheet)}>
            Delete
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>
    </a>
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
