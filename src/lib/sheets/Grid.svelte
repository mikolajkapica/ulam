<script lang="ts">
  import Card from "./Card.svelte";
  import Dialogs from "./Dialogs.svelte";
  import type { Sheet, Collection } from "$lib/server/db/schema";
  import {
    updateSheet as updateSheetCommand,
    deleteSheet as deleteSheetCommand,
  } from "./api.remote";

  type SheetWithCount = Sheet & { problemCount: number };
  type CollectionWithCounts = Collection & {
    sheetCount: number;
    problemCount: number;
  };

  const {
    sheets,
    collections,
    collectionId = null,
  } = $props<{
    sheets: (Sheet & { problemCount: number })[];
    collections: (Collection & { sheetCount: number; problemCount: number })[];
    collectionId?: string | null;
  }>();

  interface SheetState {
    renameDialogOpen: boolean;
    deleteDialogOpen: boolean;
    moveToCollectionDialogOpen: boolean;
    selectedSheet: SheetWithCount | null;
    newSheetName: string;
    selectedCollectionIdForMove: string | undefined;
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
      };
    }
  }

  const sheetState: SheetState = $state({
    renameDialogOpen: false,
    deleteDialogOpen: false,
    moveToCollectionDialogOpen: false,
    selectedSheet: null,
    newSheetName: "",
    selectedCollectionIdForMove: undefined,
  });

  const actions = $derived<SheetActions>(
    new SheetActions(sheetState, { collections, collectionId }),
  );
</script>

<div
  class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
>
  {#each sheets as sheet (sheet.id)}
    <Card
      {sheet}
      showMoveToCollection={collections.length > 0}
      onRename={(sheet) => actions.openRenameDialog(sheet)}
      onMoveToCollection={(sheet) => actions.openMoveToCollectionDialog(sheet)}
      onRemoveFromCollection={(sheet) => {
        sheetState.selectedSheet = sheet;
        void actions.removeFromCollection();
      }}
      onDelete={(sheet) => actions.openDeleteDialog(sheet)}
    />
  {/each}
</div>

<Dialogs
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
