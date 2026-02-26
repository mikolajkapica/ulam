<script lang="ts">
  import Card from "$lib/features/sheets/card.svelte";
  import UploadCard from "$lib/features/sheets/upload-card.svelte";
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import { FileText } from "@lucide/svelte";
  import RenameSheetDialog from "$lib/features/sheets/dialogs/rename-sheet-dialog.svelte";
  import DeleteSheetDialog from "$lib/features/sheets/dialogs/delete-sheet-dialog.svelte";
  import MoveSheetDialog from "$lib/features/sheets/dialogs/move-sheet-dialog.svelte";
  import type { Collection, Sheet } from "$lib/server/db/schema";

  let {
    collectionPath,
    sheets,
    collections,
    uploading,
    onUpload,
    onRename,
    onDelete,
    onMove,
  } = $props<{
    collectionPath: string;
    sheets: Sheet[];
    collections: Collection[];
    uploading: boolean;
    onUpload: (files: File[]) => void | Promise<void>;
    onRename: (sheet: Sheet, newName: string) => void | Promise<void>;
    onDelete: (sheet: Sheet) => void | Promise<void>;
    onMove: (sheet: Sheet, newCollectionId: string) => void | Promise<void>;
  }>();

  type ActiveDialog = "rename" | "delete" | "move";
  let activeSheet: Sheet | null = $state(null);
  let activeDialog = $state<ActiveDialog | null>(null);
  let fileInput: HTMLInputElement | undefined;

  function openDialog(dialog: ActiveDialog, sheet: Sheet) {
    activeSheet = sheet;
    activeDialog = dialog;
  }

  function handleDialogOpenChange(isOpen: boolean) {
    if (isOpen === false) {
      activeDialog = null;
      activeSheet = null;
    }
  }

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
    <UploadCard {uploading} onClick={() => fileInput?.click()} />
    {#each sheets as sheet (sheet.id)}
      <a href={getSheetHref(sheet)} class="block w-36 sm:w-40">
        <ContextMenu.Root>
          <ContextMenu.Trigger class="contents">
            <Card {sheet} />
          </ContextMenu.Trigger>
          <ContextMenu.Content class="w-48">
            <ContextMenu.Item onclick={() => openDialog("rename", sheet)}>
              Rename
            </ContextMenu.Item>
            <ContextMenu.Item onclick={() => openDialog("move", sheet)}>
              Move to collection
            </ContextMenu.Item>
            <ContextMenu.Item onclick={() => openDialog("delete", sheet)}>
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
  class="hidden"
  onchange={(event) => onFileChange(event)}
  accept=".pdf,image/*"
/>

{#if activeSheet !== null}
  <RenameSheetDialog
    sheet={activeSheet}
    isOpen={activeDialog === "rename"}
    onOpenChange={handleDialogOpenChange}
    onConfirm={(newName) => onRename(activeSheet, newName)}
    onCancel={() => {}}
  />
  <DeleteSheetDialog
    sheet={activeSheet}
    isOpen={activeDialog === "delete"}
    onOpenChange={handleDialogOpenChange}
    onConfirm={() => onDelete(activeSheet)}
    onCancel={() => {}}
  />
  <MoveSheetDialog
    sheet={activeSheet}
    {collections}
    isOpen={activeDialog === "move"}
    onOpenChange={handleDialogOpenChange}
    onConfirm={(newCollectionId) => onMove(activeSheet, newCollectionId)}
    onCancel={() => {}}
  />
{/if}
