<script lang="ts">
  import Card from "./Card.svelte";
  import UploadCard from "./UploadCard.svelte";
  import type { Sheet } from "$lib/server/db/schema";
  import { handleUpload } from "./upload";
  import {
    getSheetsByCollectionId,
    updateSheet,
    deleteSheet,
  } from "./api.remote";
  import { runRemoteAction } from "$lib/utils";
  import RenameSheetDialog from "./dialogs/RenameSheetDialog.svelte";
  import DeleteSheetDialog from "./dialogs/DeleteSheetDialog.svelte";
  import MoveSheetDialog from "./dialogs/MoveSheetDialog.svelte";
  import { getCollections } from "$lib/collections/api.remote";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";

  let { collectionPath, collectionId } = $props<{
    collectionPath: string;
    collectionId: string;
  }>();

  let sheets = $derived(await getSheetsByCollectionId(collectionId));

  usePollingRefresh({
    shouldPoll: () => sheets.some((s) => s.state === "processing"),
    refresh: () => getSheetsByCollectionId(collectionId).refresh(),
  });

  let uploading = $state(false);
  let fileInput: HTMLInputElement | undefined;

  let activeSheet: Sheet | undefined = $state(undefined);
  let isRenameDialogOpen = $state(false);
  let isDeleteDialogOpen = $state(false);
  let isMoveDialogOpen = $state(false);

  async function onFileChange(e: Event) {
    const target = e.target as HTMLInputElement;

    if (target.files && target.files.length > 0) {
      await handleUpload({
        files: Array.from(target.files),
        collectionId,
      });
      target.value = "";
    }
  }

  function openRenameDialog(sheet: Sheet) {
    activeSheet = sheet;
    isRenameDialogOpen = true;
  }

  function openDeleteDialog(sheet: Sheet) {
    activeSheet = sheet;
    isDeleteDialogOpen = true;
  }

  function openMoveDialog(sheet: Sheet) {
    activeSheet = sheet;
    isMoveDialogOpen = true;
  }

  async function handleRename(newName: string) {
    if (!activeSheet) return;
    const sheet = activeSheet;
    await runRemoteAction({
      errorMessage: "Error renaming sheet",
      action: () =>
        updateSheet({
          id: sheet.id,
          oldCollectionId: sheet.collectionId,
          newName,
        }).updates(getSheetsByCollectionId(collectionId)),
    });
  }

  async function handleDelete() {
    if (!activeSheet || !activeSheet.collectionId) return;
    const sheet = activeSheet;
    await runRemoteAction({
      errorMessage: "Error deleting sheet",
      action: () =>
        deleteSheet({
          id: sheet.id,
          collectionId: sheet.collectionId,
        }).updates(getSheetsByCollectionId(collectionId)),
    });
  }

  async function handleMove(newCollectionId: string) {
    if (!activeSheet) return;
    const sheet = activeSheet;
    await runRemoteAction({
      errorMessage: "Error moving sheet",
      action: () =>
        updateSheet({
          id: sheet.id,
          oldCollectionId: sheet.collectionId,
          newCollectionId,
        }).updates(getSheetsByCollectionId(collectionId)),
    });
  }
</script>

<div class="flex flex-wrap gap-3 sm:gap-4">
  <UploadCard {uploading} onClick={() => fileInput?.click()} />
  {#each sheets as sheet (sheet.id)}
    <Card
      {sheet}
      {collectionPath}
      onRename={() => openRenameDialog(sheet)}
      onDelete={() => openDeleteDialog(sheet)}
      onMove={() => openMoveDialog(sheet)}
    />
  {/each}
</div>

<input
  bind:this={fileInput}
  type="file"
  multiple
  class="hidden"
  onchange={(e) => onFileChange(e)}
  accept=".pdf,image/*"
/>

{#if activeSheet}
  <RenameSheetDialog
    sheet={activeSheet}
    isOpen={isRenameDialogOpen}
    onOpenChange={(v) => (isRenameDialogOpen = v)}
    onConfirm={handleRename}
    onCancel={() => {}}
  />
  <DeleteSheetDialog
    sheet={activeSheet}
    isOpen={isDeleteDialogOpen}
    onOpenChange={(v) => (isDeleteDialogOpen = v)}
    onConfirm={handleDelete}
    onCancel={() => {}}
  />
  <MoveSheetDialog
    sheet={activeSheet}
    collections={await getCollections()}
    isOpen={isMoveDialogOpen}
    onOpenChange={(v) => (isMoveDialogOpen = v)}
    onConfirm={handleMove}
    onCancel={() => {}}
  />
{/if}
