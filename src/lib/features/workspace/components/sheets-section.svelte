<script lang="ts">
  import SheetsGrid from "$lib/features/sheets/grid.svelte";
  import { FileText } from "@lucide/svelte";
  import { handleUpload } from "$lib/features/sheets/upload";
  import {
    getSheetsByCollectionId,
    updateSheet,
    deleteSheet,
  } from "$lib/features/sheets/api.remote";
  import { runRemoteAction } from "$lib/utils";
  import RenameSheetDialog from "$lib/features/sheets/dialogs/rename-sheet-dialog.svelte";
  import DeleteSheetDialog from "$lib/features/sheets/dialogs/delete-sheet-dialog.svelte";
  import MoveSheetDialog from "$lib/features/sheets/dialogs/move-sheet-dialog.svelte";
  import { getCollections } from "$lib/features/collections/api.remote";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import type { Sheet } from "$lib/server/db/schema";

  let { collectionPath, collectionId } = $props<{
    collectionPath: string;
    collectionId: string | null | undefined;
  }>();

  const stableCollectionId = $derived(
    typeof collectionId === "string" && collectionId.length > 0
      ? collectionId
      : null,
  );

  let sheets = $derived(
    stableCollectionId === null
      ? []
      : await getSheetsByCollectionId(stableCollectionId),
  );
  const collections = $derived(await getCollections());

  usePollingRefresh({
    shouldPoll: () =>
      stableCollectionId !== null &&
      sheets.some((sheet) => sheet.state === "processing"),
    refresh: () => {
      if (stableCollectionId === null) {
        return;
      }

      getSheetsByCollectionId(stableCollectionId).refresh();
    },
  });

  let uploading = $state(false);

  let activeSheet: Sheet | undefined = $state(undefined);
  let isRenameDialogOpen = $state(false);
  let isDeleteDialogOpen = $state(false);
  let isMoveDialogOpen = $state(false);

  async function onUpload(files: File[]) {
    if (stableCollectionId === null || files.length === 0) {
      return;
    }

    uploading = true;
    try {
      await handleUpload({
        files,
        collectionId: stableCollectionId,
      });
    } finally {
      uploading = false;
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
    if (!activeSheet || stableCollectionId === null) return;
    const sheet = activeSheet;
    await runRemoteAction({
      errorMessage: "Error renaming sheet",
      action: () =>
        updateSheet({
          id: sheet.id,
          oldCollectionId: sheet.collectionId,
          newName,
        }).updates(getSheetsByCollectionId(stableCollectionId)),
    });
  }

  async function handleDelete() {
    if (
      !activeSheet ||
      !activeSheet.collectionId ||
      stableCollectionId === null
    )
      return;
    const sheet = activeSheet;
    await runRemoteAction({
      errorMessage: "Error deleting sheet",
      action: () =>
        deleteSheet({
          id: sheet.id,
          collectionId: sheet.collectionId,
        }).updates(getSheetsByCollectionId(stableCollectionId)),
    });
  }

  async function handleMove(newCollectionId: string) {
    if (!activeSheet || stableCollectionId === null) return;
    const sheet = activeSheet;
    await runRemoteAction({
      errorMessage: "Error moving sheet",
      action: () =>
        updateSheet({
          id: sheet.id,
          oldCollectionId: sheet.collectionId,
          newCollectionId,
        }).updates(getSheetsByCollectionId(stableCollectionId)),
    });
  }
</script>

<div>
  <div class="flex items-center gap-3 mb-4">
    <FileText class="w-5 h-5 text-muted-foreground" />
    <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
  </div>
  <SheetsGrid
    {collectionPath}
    {sheets}
    {uploading}
    {onUpload}
    onRename={openRenameDialog}
    onDelete={openDeleteDialog}
    onMove={openMoveDialog}
  />
</div>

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
