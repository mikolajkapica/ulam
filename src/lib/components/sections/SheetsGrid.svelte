<script lang="ts">
  import SheetCard from "$lib/components/SheetCard.svelte";
  import UploadCard from "$lib/components/UploadCard.svelte";
  import SheetDialogs from "$lib/components/dialogs/SheetDialogs.svelte";
  import {
    SheetActions,
    type SheetState,
  } from "$lib/composables/sheets.actions";
  import { type SheetWithCount, type CollectionWithCounts } from "$lib/db";

  const {
    sheets,
    collections,
    collectionId = null,
    showRemoveFromCollection = false,
    uploadLabel = "Upload new",
    minHeightClass = "min-h-90",
    containerClass = "mx-auto px-4 pt-12 pb-16 max-w-7xl",
    processingSheets = [],
    onDrop,
  } = $props<{
    sheets: SheetWithCount[];
    collections: CollectionWithCounts[];
    collectionId?: string | null;
    showRemoveFromCollection?: boolean;
    uploadLabel?: string;
    minHeightClass?: string;
    containerClass?: string;
    processingSheets?: Array<{ id: string; name: string }>;
    onDrop?: (upload: (files: File[]) => Promise<void>) => void;
  }>();

  let fileInput: HTMLInputElement | undefined;

  const sheetState: SheetState = $state({
    uploading: false,
    renameDialogOpen: false,
    deleteDialogOpen: false,
    moveToCollectionDialogOpen: false,
    selectedSheet: null,
    newSheetName: "",
    selectedCollectionIdForMove: undefined,
    fileInput,
  });

  const actions = $derived<SheetActions>(
    new SheetActions(sheetState, { collections, collectionId }),
  );

  $effect(() => {
    onDrop?.((files: File[]) => actions.upload(files));
    sheetState.fileInput = fileInput;
  });
</script>

<div class={containerClass}>
  <div
    class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
  >
    {#each processingSheets as processingSheet (processingSheet.id)}
      <SheetCard
        sheet={{
          id: processingSheet.id,
          name: processingSheet.name,
          createdAt: Date.now(),
          collectionId: null,
          problemCount: 0,
        }}
        showMoveToCollection={false}
        {showRemoveFromCollection}
        {minHeightClass}
        isProcessing={true}
        onNavigate={() => {}}
        onRename={() => {}}
        onMoveToCollection={() => {}}
        onRemoveFromCollection={() => {}}
        onDelete={() => {}}
      />
    {/each}
    {#each sheets as sheet (sheet.id)}
      <SheetCard
        {sheet}
        showMoveToCollection={collections.length > 0}
        {showRemoveFromCollection}
        {minHeightClass}
        onNavigate={(sheet) => actions.utils.navigateToSheet(sheet)}
        onRename={(sheet) => actions.openRenameDialog(sheet)}
        onMoveToCollection={(sheet) =>
          actions.openMoveToCollectionDialog(sheet)}
        onRemoveFromCollection={(sheet) => {
          if (!showRemoveFromCollection) return;
          sheetState.selectedSheet = sheet;
          void actions.removeFromCollection();
        }}
        onDelete={(sheet) => actions.openDeleteDialog(sheet)}
      />
    {/each}

    <UploadCard
      uploading={sheetState.uploading}
      label={uploadLabel}
      {minHeightClass}
      onClick={() => fileInput?.click()}
    />
  </div>

  <input
    bind:this={fileInput}
    type="file"
    class="hidden"
    onchange={(e) => actions.onFileChange(e)}
    accept=".pdf,image/*"
  />
</div>

<SheetDialogs
  bind:renameDialogOpen={sheetState.renameDialogOpen}
  bind:deleteDialogOpen={sheetState.deleteDialogOpen}
  bind:moveToCollectionDialogOpen={sheetState.moveToCollectionDialogOpen}
  bind:newSheetName={sheetState.newSheetName}
  bind:selectedCollectionIdForMove={sheetState.selectedCollectionIdForMove}
  selectedSheet={sheetState.selectedSheet}
  {collections}
  onRename={() => actions.renameSheet()}
  onDelete={() => actions.deleteSheet()}
  onMoveToCollection={() => actions.moveSheetToCollection()}
  getCollectionName={actions.utils.getCollectionName}
/>
