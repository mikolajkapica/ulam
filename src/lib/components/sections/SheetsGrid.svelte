<script lang="ts">
  import SheetCard from "$lib/components/SheetCard.svelte";
  import UploadCard from "$lib/components/UploadCard.svelte";
  import SheetDialogs from "$lib/components/dialogs/SheetDialogs.svelte";
  import type { Sheet, Collection } from "@/db/schema";
  import {
    createSheet as createSheetCommand,
    updateSheet as updateSheetCommand,
    deleteSheet as deleteSheetCommand,
  } from "$lib/remote/sheets.remote";
  import { extractProblems } from "$lib/remote/extract.remote";
  import { solveProblem as solveProblemCommand } from "$lib/remote/solve.remote";
  import { createProblems } from "$lib/remote/problems.remote";

  type ExtractResponse = Awaited<ReturnType<typeof extractProblems>>;
  type SheetWithCount = Sheet & { problemCount: number };
  type CollectionWithCounts = Collection & {
    sheetCount: number;
    problemCount: number;
  };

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
    sheets: (Sheet & { problemCount: number })[];
    collections: (Collection & { sheetCount: number; problemCount: number })[];
    collectionId?: string | null;
    showRemoveFromCollection?: boolean;
    uploadLabel?: string;
    minHeightClass?: string;
    containerClass?: string;
    processingSheets?: Array<{ id: string; name: string }>;
    onDrop?: (upload: (files: File[]) => Promise<void>) => void;
  }>();

  interface SheetState {
    uploading: boolean;
    renameDialogOpen: boolean;
    deleteDialogOpen: boolean;
    moveToCollectionDialogOpen: boolean;
    selectedSheet: SheetWithCount | null;
    newSheetName: string;
    selectedCollectionIdForMove: string | undefined;
    fileInput: HTMLInputElement | undefined;
  }

  interface SheetConfig {
    collections: CollectionWithCounts[];
    collectionId: string | null;
  }

  class SheetActions {
    state: SheetState;
    config: SheetConfig;

    constructor(state: SheetState, config: SheetConfig) {
      this.state = state;
      this.config = config;
    }

    async upload(files: File[]): Promise<void> {
      this.state.uploading = true;

      try {
        const extractions: ExtractResponse[] = await Promise.all(
          files.map((file) => this.extractFromFile(file)),
        );
        const problems = extractions.flatMap((e) => e.problems);
        const sheetName = files[0].name.replace(/\.[^/.]+$/, "");
        const sheetId = crypto.randomUUID();

        await createSheetCommand({
          id: sheetId,
          name: sheetName,
          collectionId: this.config.collectionId,
          createdAt: Date.now(),
        });

        await createProblems(
          problems.map((p) => ({
            id: p.id,
            sheetId,
            statement: p.statement,
          })),
        );

        void Promise.all(
          problems.map(async (p) => {
            await solveProblemCommand({
              problemId: p.id,
              statement: p.statement,
            });
          }),
        );

        const input = this.state.fileInput;
        if (input) input.value = "";
      } catch (error) {
        console.error("Error extracting problems:", error);
        alert("Failed to extract problems from file");
      } finally {
        this.state.uploading = false;
      }
    }

    private async extractFromFile(file: File): Promise<ExtractResponse> {
      const text = await file.text();
      return extractProblems({
        fileData: text,
        mimeType: file.type,
        fileName: file.name,
      });
    }

    async onFileChange(e: Event): Promise<void> {
      const target = e.target as HTMLInputElement;
      if (target.files && target.files.length > 0) {
        await this.upload(Array.from(target.files));
      }
    }

    openRenameDialog(sheet: SheetWithCount): void {
      this.state.selectedSheet = sheet;
      this.state.newSheetName = sheet.name;
      this.state.renameDialogOpen = true;
    }

    openDeleteDialog(sheet: SheetWithCount): void {
      this.state.selectedSheet = sheet;
      this.state.deleteDialogOpen = true;
    }

    openMoveToCollectionDialog(sheet: SheetWithCount): void {
      this.state.selectedSheet = sheet;
      this.state.selectedCollectionIdForMove = undefined;
      this.state.moveToCollectionDialogOpen = true;
    }

    async renameSheet(): Promise<void> {
      if (!this.state.selectedSheet) return;

      try {
        await updateSheetCommand({
          id: this.state.selectedSheet.id,
          name: this.state.newSheetName,
          prevCollectionId: this.config.collectionId,
        });
        this.state.renameDialogOpen = false;
      } catch (error) {
        console.error("Error renaming sheet:", error);
        alert("Failed to rename sheet");
        throw error;
      }
    }

    async deleteSheet(): Promise<void> {
      if (!this.state.selectedSheet) return;

      try {
        await deleteSheetCommand({
          id: this.state.selectedSheet.id,
          collectionId: this.config.collectionId,
        });
        this.state.deleteDialogOpen = false;
      } catch (error) {
        console.error("Error deleting sheet:", error);
        alert("Failed to delete sheet");
        throw error;
      }
    }

    async removeFromCollection(): Promise<void> {
      if (!this.state.selectedSheet) return;

      try {
        await updateSheetCommand({
          id: this.state.selectedSheet.id,
          collectionId: null,
          prevCollectionId: this.config.collectionId,
        });
        this.state.deleteDialogOpen = false;
      } catch (error) {
        console.error("Error removing sheet from collection:", error);
        alert("Failed to remove sheet from collection");
        throw error;
      }
    }

    async moveSheetToCollection(): Promise<void> {
      if (!this.state.selectedSheet || !this.state.selectedCollectionIdForMove)
        return;

      try {
        await updateSheetCommand({
          id: this.state.selectedSheet.id,
          collectionId: this.state.selectedCollectionIdForMove,
          prevCollectionId: this.config.collectionId,
        });
        this.state.moveToCollectionDialogOpen = false;
      } catch (error) {
        console.error("Error moving sheet to collection:", error);
        alert("Failed to move sheet to collection");
        throw error;
      }
    }

    get utils() {
      return {
        getCollectionName: (id: string | undefined) => {
          if (!id) return "Select a collection";
          const collection = this.config.collections.find((c) => c.id === id);
          return collection?.name ?? "Select a collection";
        },
        navigateToSheet: (sheetId: string) => {
          window.location.href = `/${sheetId}`;
        },
      };
    }
  }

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
