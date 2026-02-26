<script lang="ts">
  import Card from "./card.svelte";
  import type { Collection } from "$lib/server/db/schema";
  import {
    getDirectDescendantsOfCollection,
    updateCollection,
    deleteCollection,
  } from "./api.remote";
  import { runRemoteAction } from "$lib/utils";
  import RenameCollectionDialog from "./dialogs/rename-collection-dialog.svelte";
  import DeleteCollectionDialog from "./dialogs/delete-collection-dialog.svelte";
  import ChangeCollectionColorDialog from "./dialogs/change-collection-color-dialog.svelte";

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
    const collection = activeCollection;
    await runRemoteAction({
      errorMessage: "Error renaming collection",
      action: () =>
        updateCollection({
          id: collection.id,
          newName,
        }).updates(getDirectDescendantsOfCollection({ collectionPath })),
    });
  }

  async function handleDelete() {
    if (!activeCollection) return;
    const collection = activeCollection;
    await runRemoteAction({
      errorMessage: "Error deleting collection",
      action: () =>
        deleteCollection({
          id: collection.id,
        }).updates(getDirectDescendantsOfCollection({ collectionPath })),
    });
  }

  async function handleChangeColor(newColorHue: number) {
    if (!activeCollection) return;
    const collection = activeCollection;
    await runRemoteAction({
      errorMessage: "Error changing collection color",
      action: () =>
        updateCollection({
          id: collection.id,
          newColorHue,
        }).updates(getDirectDescendantsOfCollection({ collectionPath })),
    });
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



