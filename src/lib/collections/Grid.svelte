<script lang="ts">
  import Card from "./Card.svelte";
  import type { Collection } from "$lib/server/db/schema";
  import {
    getDirectDescendantsOfCollection,
    updateCollection,
    deleteCollection,
  } from "./api.remote";
  import { toast } from "svelte-sonner";
  import RenameCollectionDialog from "./dialogs/RenameCollectionDialog.svelte";
  import DeleteCollectionDialog from "./dialogs/DeleteCollectionDialog.svelte";
  import ChangeCollectionColorDialog from "./dialogs/ChangeCollectionColorDialog.svelte";

  const { collectionPath } = $props<{
    collectionPath: string;
  }>();

  const collections = $derived(
    await getDirectDescendantsOfCollection({ collectionPath }),
  );

  let activeCollection: Collection | undefined = $state(undefined);
  let isRenameDialogOpen = $state(false);
  let isDeleteDialogOpen = $state(false);
  let isChangeColorDialogOpen = $state(false);

  function openRenameDialog(collection: Collection) {
    activeCollection = collection;
    isRenameDialogOpen = true;
  }

  function openDeleteDialog(collection: Collection) {
    activeCollection = collection;
    isDeleteDialogOpen = true;
  }

  function openChangeColorDialog(collection: Collection) {
    activeCollection = collection;
    isChangeColorDialogOpen = true;
  }

  async function handleRename(newName: string) {
    if (!activeCollection) return;
    try {
      await updateCollection({
        id: activeCollection.id,
        newName,
      }).updates(getDirectDescendantsOfCollection({ collectionPath }));
    } catch (error) {
      console.error("Error renaming collection:", error);
      toast("Error renaming collection");
    }
  }

  async function handleDelete() {
    if (!activeCollection) return;
    try {
      await deleteCollection({
        id: activeCollection.id,
      }).updates(getDirectDescendantsOfCollection({ collectionPath }));
    } catch (error) {
      console.error("Error deleting collection:", error);
      toast("Error deleting collection");
    }
  }

  async function handleChangeColor(newColorHue: number) {
    if (!activeCollection) return;
    try {
      await updateCollection({
        id: activeCollection.id,
        newColorHue,
      }).updates(getDirectDescendantsOfCollection({ collectionPath }));
    } catch (error) {
      console.error("Error changing collection color:", error);
      toast("Error changing collection color");
    }
  }
</script>

{#if collections.length > 0}
  <div class="flex flex-wrap gap-3 sm:gap-4">
    {#each collections as collection (collection.id)}
      <Card
        {collection}
        onRename={() => openRenameDialog(collection)}
        onDelete={() => openDeleteDialog(collection)}
        onChangeColor={() => openChangeColorDialog(collection)}
      />
    {/each}
  </div>
{:else}
  <p class="text-sm text-muted-foreground">No collections yet</p>
{/if}

{#if activeCollection}
  <RenameCollectionDialog
    collection={activeCollection}
    isOpen={isRenameDialogOpen}
    onOpenChange={(v) => (isRenameDialogOpen = v)}
    onConfirm={handleRename}
    onCancel={() => {}}
  />
  <DeleteCollectionDialog
    collection={activeCollection}
    isOpen={isDeleteDialogOpen}
    onOpenChange={(v) => (isDeleteDialogOpen = v)}
    onConfirm={handleDelete}
    onCancel={() => {}}
  />
  <ChangeCollectionColorDialog
    collection={activeCollection}
    isOpen={isChangeColorDialogOpen}
    onOpenChange={(v) => (isChangeColorDialogOpen = v)}
    onConfirm={handleChangeColor}
    onCancel={() => {}}
  />
{/if}
