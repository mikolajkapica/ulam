<script lang="ts">
  import SheetCard from "$lib/components/SheetCard.svelte";
  import UploadCard from "$lib/components/UploadCard.svelte";
  import SheetDialogs from "$lib/components/dialogs/SheetDialogs.svelte";
  import SheetPreview from "$lib/components/SheetPreview.svelte";
  import { createSheetsHandlers } from "$lib/logic/sheets";
  import {
    api,
    type SheetWithCount,
    type CollectionWithCounts,
  } from "$lib/api";
  import { invalidateAll } from "$app/navigation";

  const {
    sheets,
    collections,
    collectionId = null,
    showRemoveFromCollection = false,
    uploadLabel = "Upload new",
    minHeightClass = "min-h-90",
    containerClass = "mx-auto px-4 pt-12 pb-16 max-w-7xl",
    processingSheets = [],
  } = $props<{
    sheets: SheetWithCount[];
    collections: CollectionWithCounts[];
    collectionId?: string | null;
    showRemoveFromCollection?: boolean;
    uploadLabel?: string;
    minHeightClass?: string;
    containerClass?: string;
    processingSheets?: Array<{ id: string; name: string }>;
  }>();

  let previewOpen = $state(false);
  let previewProblems = $state<Array<{ id: string; statement: string }>>([]);
  let sheetName = $state("");
  let fileInput = $state<HTMLInputElement>();
  let uploading = $state(false);
  let isDuplicate = $state(false);

  let renameDialogOpen = $state(false);
  let deleteDialogOpen = $state(false);
  let selectedSheet = $state<SheetWithCount | null>(null);
  let newSheetName = $state("");

  let moveToCollectionDialogOpen = $state(false);
  let selectedCollectionIdForMove = $state<string | undefined>(undefined);

  const handlers = createSheetsHandlers({
    api,
    getSheets: () => sheets,
    getOtherCollections: () => collections,
    getCollectionId: () => collectionId,
    getPreviewProblems: () => previewProblems,
    getSheetName: () => (renameDialogOpen ? newSheetName : sheetName),
    getSelectedSheet: () => selectedSheet,
    getSelectedCollectionIdForMove: () => selectedCollectionIdForMove,
    getFileInput: () => fileInput,
    setPreviewOpen: (value) => (previewOpen = value),
    setPreviewProblems: (value) => (previewProblems = value),
    setSheetName: (value) => (sheetName = value),
    setUploading: (value) => (uploading = value),
    setIsDuplicate: (value) => (isDuplicate = value),
    setRenameDialogOpen: (value) => (renameDialogOpen = value),
    setDeleteDialogOpen: (value) => (deleteDialogOpen = value),
    setMoveToCollectionDialogOpen: (value) =>
      (moveToCollectionDialogOpen = value),
    setSelectedSheet: (value) => (selectedSheet = value),
    setNewSheetName: (value) => (newSheetName = value),
    setSelectedCollectionIdForMove: (value) =>
      (selectedCollectionIdForMove = value),
    invalidate: () => invalidateAll(),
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
        onNavigate={handlers.navigateToSheet}
        onRename={handlers.openRenameDialog}
        onMoveToCollection={handlers.openMoveToCollectionDialog}
        onRemoveFromCollection={(sheet) => {
          if (!showRemoveFromCollection) return;
          selectedSheet = sheet;
          void handlers.removeFromCollection();
        }}
        onDelete={handlers.openDeleteDialog}
      />
    {/each}

    <UploadCard
      {uploading}
      label={uploadLabel}
      {minHeightClass}
      onClick={() => fileInput?.click()}
    />
  </div>

  <input
    bind:this={fileInput}
    type="file"
    class="hidden"
    onchange={handlers.onFileChange}
    accept=".pdf,image/*"
  />
</div>

<SheetDialogs
  bind:renameDialogOpen
  bind:deleteDialogOpen
  bind:moveToCollectionDialogOpen
  bind:newSheetName
  bind:selectedCollectionIdForMove
  {selectedSheet}
  {collections}
  onRename={handlers.renameSheet}
  onDelete={handlers.deleteSheet}
  onMoveToCollection={handlers.moveSheetToCollection}
  getCollectionName={handlers.getCollectionName}
/>

<SheetPreview
  bind:open={previewOpen}
  bind:sheetName
  problems={previewProblems}
  {isDuplicate}
  onConfirm={handlers.createSheet}
  onCancel={handlers.cancelPreview}
/>
