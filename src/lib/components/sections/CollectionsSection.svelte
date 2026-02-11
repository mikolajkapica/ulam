<script lang="ts">
  import CollectionCard from "$lib/components/CollectionCard.svelte";
  import CollectionDialogs from "$lib/components/dialogs/CollectionDialogs.svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import {
    getCollections,
    createCollection as createCollectionCommand,
    updateCollection as updateCollectionCommand,
    deleteCollection as deleteCollectionCommand,
  } from "$lib/remote/collections.remote";
  import type { Collection } from "@/db/schema";
  import { hslColors } from "@/utils";
  import { Plus, BookOpen } from "@lucide/svelte";

  type CollectionWithCounts = Collection & {
    sheetCount: number;
    problemCount: number;
  };

  type TextbookColor = {
    bgFrom: string;
    bgTo: string;
    spine: string;
    accent: string;
    line: string;
    id: string;
  };

  const TEXTBOOK_COLORS: readonly TextbookColor[] = [
    { ...hslColors(346), id: "rose", line: "#be185d" },
    { ...hslColors(160), id: "emerald", line: "#059669" },
    { ...hslColors(239), id: "indigo", line: "#4f46e5" },
    { ...hslColors(38), id: "amber", line: "#d97706" },
    { ...hslColors(199), id: "sky", line: "#0284c7" },
    { ...hslColors(263), id: "violet", line: "#7c3aed" },
    { ...hslColors(25), id: "orange", line: "#ea580c" },
  ];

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
      this.state.customHue = collection.color.startsWith("custom:")
        ? parseInt(collection.color.substring(7))
        : 210;
      this.state.changeColorDialogOpen = true;
    }

    async createCollection(): Promise<void> {
      const name = this.state.newCollectionName.trim();
      if (!name) return;

      try {
        const randomColor =
          TEXTBOOK_COLORS[Math.floor(Math.random() * TEXTBOOK_COLORS.length)];
        await createCollectionCommand({
          id: crypto.randomUUID(),
          name,
          color: randomColor.id,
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
          color: `custom:${this.state.customHue}`,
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
</script>

{#await getCollections() then collections}
  <div class="mb-12">
    <div class="flex items-center justify-between mb-6">
      <div class="flex items-center gap-3">
        <BookOpen class="w-5 h-5 text-muted-foreground" />
        <h2 class="text-lg font-semibold tracking-tight">Collections</h2>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onclick={() => actions.openCreateDialog()}
        class="gap-2"
      >
        <Plus class="w-4 h-4" />
        New collection
      </Button>
    </div>

    <div
      class="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
    >
      {#each collections as collection (collection.id)}
        <CollectionCard
          {collection}
          onNavigate={(collectionName) =>
            (window.location.href = `/collection/${collectionName}`)}
          onRename={(collection) => actions.openRenameDialog(collection)}
          onChangeColor={(collection) =>
            actions.openChangeColorDialog(collection)}
          onDelete={(collection) => actions.openDeleteDialog(collection)}
        />
      {/each}
    </div>
  </div>
{/await}

<CollectionDialogs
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
