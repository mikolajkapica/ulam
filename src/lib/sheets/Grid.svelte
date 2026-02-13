<script lang="ts">
  import Card from "./Card.svelte";
  import UploadCard from "./UploadCard.svelte";
  import type { Sheet } from "$lib/server/db/schema";
  import { handleUpload } from "./upload";
  import { getCollectionByPath } from "@/collections/api.remote";
  import {
    getSheetsByCollectionId,
    updateSheet,
    deleteSheet,
  } from "./api.remote";
  import { toast } from "svelte-sonner";
  import RenameSheetDialog from "./dialogs/RenameSheetDialog.svelte";
  import DeleteSheetDialog from "./dialogs/DeleteSheetDialog.svelte";
  import MoveSheetDialog from "./dialogs/MoveSheetDialog.svelte";
  import { getCollections } from "@/collections/api.remote";

  let { collectionPath, collectionId } = $props<{
    collectionPath: string;
    collectionId: string;
  }>();

  let sheets = $state<Sheet[]>([]);
  let collections = $state<Awaited<ReturnType<typeof getCollections>>>([]);

  $effect(() => {
    getSheetsByCollectionId(collectionId).then((data) => {
      sheets = data;
    });
  });

  $effect(() => {
    if (isMoveDialogOpen) {
      getCollections().then((data) => {
        collections = data;
      });
    }
  });

  let uploading = $state(false);
  let fileInput: HTMLInputElement | undefined;

  let activeSheet: Sheet | undefined = $state(undefined);
  let isRenameDialogOpen = $state(false);
  let isDeleteDialogOpen = $state(false);
  let isMoveDialogOpen = $state(false);

  async function onFileChange(e: Event): Promise<void> {
    const target = e.target as HTMLInputElement;
    const collection = await getCollectionByPath(collectionPath);

    if (target.files && target.files.length > 0) {
      await handleUpload({
        files: Array.from(target.files),
        collectionId: collection.id,
      });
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
    try {
      await updateSheet({
        id: activeSheet.id,
        oldCollectionId: activeSheet.collectionId,
        newName,
      }).updates(getSheetsByCollectionId(collectionId));
    } catch (error) {
      console.error("Error renaming sheet:", error);
      toast("Error renaming sheet");
    }
  }

  async function handleDelete() {
    if (!activeSheet || !activeSheet.collectionId) return;
    try {
      await deleteSheet({
        id: activeSheet.id,
        collectionId: activeSheet.collectionId,
      }).updates(getSheetsByCollectionId(collectionId));
    } catch (error) {
      console.error("Error deleting sheet:", error);
      toast("Error deleting sheet");
    }
  }

  async function handleMove(newCollectionId: string) {
    if (!activeSheet) return;
    try {
      await updateSheet({
        id: activeSheet.id,
        oldCollectionId: activeSheet.collectionId,
        newCollectionId,
      }).updates(getSheetsByCollectionId(collectionId));
    } catch (error) {
      console.error("Error moving sheet:", error);
      toast("Error moving sheet");
    }
  }
</script>

<div class="flex flex-wrap gap-4">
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
    {collections}
    isOpen={isMoveDialogOpen}
    onOpenChange={(v) => (isMoveDialogOpen = v)}
    onConfirm={handleMove}
    onCancel={() => {}}
  />
{/if}
