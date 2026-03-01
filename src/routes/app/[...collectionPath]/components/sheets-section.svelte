<script lang="ts">
  import Card from "./sheet-card.svelte";
  import UploadCard from "./upload-card.svelte";
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import { FileText } from "@lucide/svelte";
  import type { Sheet } from "$lib/server/db/schema";

  let {
    collectionPath,
    sheets,
    uploading,
    uploadsDisabled = false,
    onUpload,
    onRenameRequest,
    onDeleteRequest,
    onMoveRequest,
  } = $props<{
    collectionPath: string;
    sheets: Sheet[];
    uploading: boolean;
    uploadsDisabled?: boolean;
    onUpload: (files: File[]) => void | Promise<void>;
    onRenameRequest: (sheet: Sheet) => void;
    onDeleteRequest: (sheet: Sheet) => void;
    onMoveRequest: (sheet: Sheet) => void;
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

<div>
  <div class="flex items-center gap-3 mb-4">
    <FileText class="w-5 h-5 text-muted-foreground" />
    <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
  </div>
  <div class="flex flex-wrap gap-3 sm:gap-4">
    <UploadCard {uploading} disabled={uploadsDisabled} onClick={() => fileInput?.click()} />
    {#each sheets as sheet (sheet.id)}
      <a href={getSheetHref(sheet)} class="block w-36 sm:w-40">
        <ContextMenu.Root>
          <ContextMenu.Trigger class="contents">
            <Card {sheet} />
          </ContextMenu.Trigger>
          <ContextMenu.Content class="w-48">
            <ContextMenu.Item onclick={() => onRenameRequest(sheet)}>
              Rename
            </ContextMenu.Item>
            <ContextMenu.Item onclick={() => onMoveRequest(sheet)}>
              Move to collection
            </ContextMenu.Item>
            <ContextMenu.Item onclick={() => onDeleteRequest(sheet)}>
              Delete
            </ContextMenu.Item>
          </ContextMenu.Content>
        </ContextMenu.Root>
      </a>
    {/each}
  </div>
</div>

<input
  bind:this={fileInput}
  type="file"
  multiple
  disabled={uploadsDisabled}
  class="hidden"
  onchange={(event) => onFileChange(event)}
  accept=".pdf,image/*"
/>
