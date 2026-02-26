<script lang="ts">
  import CollectionsGrid from "$lib/features/collections/grid.svelte";
  import { BookOpen, Plus } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import type { Collection } from "$lib/server/db/schema";
  import RenameCollectionDialog from "$lib/features/collections/dialogs/rename-collection-dialog.svelte";
  import DeleteCollectionDialog from "$lib/features/collections/dialogs/delete-collection-dialog.svelte";
  import ChangeCollectionColorDialog from "$lib/features/collections/dialogs/change-collection-color-dialog.svelte";

  let { collections, onCreate, onRename, onDelete, onChangeColor } = $props<{
    collections: Collection[];
    onCreate: () => void;
    onRename: (collection: Collection, newName: string) => void | Promise<void>;
    onDelete: (collection: Collection) => void | Promise<void>;
    onChangeColor: (
      collection: Collection,
      newColorHue: number,
    ) => void | Promise<void>;
  }>();

  type ActiveDialog = "rename" | "delete" | "color";
  let activeCollection: Collection | null = $state(null);
  let activeDialog = $state<ActiveDialog | null>(null);

  function openDialog(dialog: ActiveDialog, collection: Collection) {
    activeCollection = collection;
    activeDialog = dialog;
  }

  function handleDialogOpenChange(isOpen: boolean) {
    if (isOpen === false) {
      activeDialog = null;
      activeCollection = null;
    }
  }

</script>

<div>
  <div class="flex items-center justify-between mb-4">
    <div class="flex items-center gap-3">
      <BookOpen class="w-5 h-5 text-muted-foreground" />
      <h2 class="text-lg font-semibold tracking-tight">Collections</h2>
    </div>
    <Button variant="ghost" size="sm" onclick={onCreate} class="gap-2">
      <Plus class="w-4 h-4" />
      New collection
    </Button>
  </div>
  <CollectionsGrid
    {collections}
    onRename={(collection) => openDialog("rename", collection)}
    onDelete={(collection) => openDialog("delete", collection)}
    onChangeColor={(collection) => openDialog("color", collection)}
  />
</div>

{#if activeCollection !== null}
  <RenameCollectionDialog
    collection={activeCollection}
    isOpen={activeDialog === "rename"}
    onOpenChange={handleDialogOpenChange}
    onConfirm={(newName) => {
      if (activeCollection === null) {
        return;
      }
      return onRename(activeCollection, newName);
    }}
    onCancel={() => {}}
  />
  <DeleteCollectionDialog
    collection={activeCollection}
    isOpen={activeDialog === "delete"}
    onOpenChange={handleDialogOpenChange}
    onConfirm={() => {
      if (activeCollection === null) {
        return;
      }
      return onDelete(activeCollection);
    }}
    onCancel={() => {}}
  />
  <ChangeCollectionColorDialog
    collection={activeCollection}
    isOpen={activeDialog === "color"}
    onOpenChange={handleDialogOpenChange}
    onConfirm={(newColorHue) => {
      if (activeCollection === null) {
        return;
      }
      return onChangeColor(activeCollection, newColorHue);
    }}
    onCancel={() => {}}
  />
{/if}
