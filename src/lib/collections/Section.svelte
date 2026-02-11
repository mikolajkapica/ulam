<script lang="ts">
  import Card from "./Card.svelte";
  import Dialogs from "./Dialogs.svelte";
  import {
    createCollection as createCollectionCommand,
    updateCollection as updateCollectionCommand,
    deleteCollection as deleteCollectionCommand,
  } from "./api.remote";
  import type { Collection } from "$lib/server/db/schema";

  type CollectionWithCounts = Collection & {
    sheetCount: number;
    problemCount: number;
  };

  interface CollectionState {
    createDialogOpen: boolean;
    renameDialogOpen: boolean;
    deleteDialogOpen: boolean;
    changeColorDialogOpen: boolean;
    selectedCollection: CollectionWithCounts | null;
    newCollectionName: string;
    customHue: number;
  }

  class CollectionActions {
    constructor(state: CollectionState) {
      this.state = state;
    }

    private state: CollectionState;

    openCreateDialog(): void {
      this.state.newCollectionName = "";
      this.state.createDialogOpen = true;
    }

    openRenameDialog(collection: CollectionWithCounts): void {
      this.state.selectedCollection = collection;
      this.state.newCollectionName = collection.name;
      this.state.renameDialogOpen = true;
    }

    openDeleteDialog(collection: CollectionWithCounts): void {
      this.state.selectedCollection = collection;
      this.state.deleteDialogOpen = true;
    }

    openChangeColorDialog(collection: CollectionWithCounts): void {
      this.state.selectedCollection = collection;
      this.state.customHue = collection.colorHue;
      this.state.changeColorDialogOpen = true;
    }

    async createCollection(): Promise<void> {
      const name = this.state.newCollectionName.trim();
      if (!name) return;

      try {
        await createCollectionCommand({
          id: crypto.randomUUID(),
          name,
          colorHue: Math.floor(Math.random() * 360),
          createdAt: Date.now(),
        });
        this.state.createDialogOpen = false;
        this.state.newCollectionName = "";
      } catch (error) {
        console.error("Error creating collection:", error);
        alert("Failed to create collection");
        throw error;
      }
    }

    async renameCollection(): Promise<void> {
      if (!this.state.selectedCollection) return;

      try {
        await updateCollectionCommand({
          id: this.state.selectedCollection.id,
          name: this.state.newCollectionName,
        });
        this.state.renameDialogOpen = false;
      } catch (error) {
        console.error("Error renaming collection:", error);
        alert("Failed to rename collection");
        throw error;
      }
    }

    async deleteCollection(): Promise<void> {
      if (!this.state.selectedCollection) return;

      try {
        await deleteCollectionCommand({ id: this.state.selectedCollection.id });
        this.state.deleteDialogOpen = false;
      } catch (error) {
        console.error("Error deleting collection:", error);
        alert("Failed to delete collection");
        throw error;
      }
    }

    async changeCollectionColor(): Promise<void> {
      if (!this.state.selectedCollection) return;

      try {
        await updateCollectionCommand({
          id: this.state.selectedCollection.id,
          colorHue: this.state.customHue,
        });
        this.state.changeColorDialogOpen = false;
      } catch (error) {
        console.error("Error changing collection color:", error);
        alert("Failed to change collection color");
        throw error;
      }
    }
  }

  const state: CollectionState = $state({
    createDialogOpen: false,
    renameDialogOpen: false,
    deleteDialogOpen: false,
    changeColorDialogOpen: false,
    selectedCollection: null,
    newCollectionName: "",
    customHue: 210,
  });

  const actions = new CollectionActions(state);

  const { collections } = $props<{
    collections: CollectionWithCounts[];
  }>();
</script>

<div
  class="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
>
  {#each collections as collection (collection.id)}
    <Card
      {collection}
      onRename={(collection) => actions.openRenameDialog(collection)}
      onChangeColor={(collection) => actions.openChangeColorDialog(collection)}
      onDelete={(collection) => actions.openDeleteDialog(collection)}
    />
  {/each}
</div>

<Dialogs
  bind:createDialogOpen={state.createDialogOpen}
  bind:renameDialogOpen={state.renameDialogOpen}
  bind:deleteDialogOpen={state.deleteDialogOpen}
  bind:changeColorDialogOpen={state.changeColorDialogOpen}
  bind:newCollectionName={state.newCollectionName}
  bind:customHue={state.customHue}
  selectedCollection={state.selectedCollection}
  onCreate={() => actions.createCollection()}
  onRename={() => actions.renameCollection()}
  onDelete={() => actions.deleteCollection()}
  onChangeColor={() => actions.changeCollectionColor()}
/>
