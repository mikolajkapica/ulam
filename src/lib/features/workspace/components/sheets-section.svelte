<script lang="ts">
  import SheetsGrid from "$lib/features/sheets/grid.svelte";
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
    onRename={(sheet) => openDialog("rename", sheet)}
    onDelete={(sheet) => openDialog("delete", sheet)}
    onMove={(sheet) => openDialog("move", sheet)}
  />
</div>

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
