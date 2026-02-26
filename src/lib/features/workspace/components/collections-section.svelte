<script lang="ts">
  import Card from "$lib/features/collections/card.svelte";
  import * as ContextMenu from "$lib/components/ui/context-menu";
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

  function getCollectionHref(collection: Collection) {
    return `/app/${collection.path}`;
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
  {#if collections.length > 0}
    <div class="flex flex-wrap gap-3 sm:gap-4">
      {#each collections as collection (collection.id)}
        <ContextMenu.Root>
          <ContextMenu.Trigger class="contents">
            <a href={getCollectionHref(collection)} class="contents">
              <Card {collection} />
            </a>
          </ContextMenu.Trigger>
          <ContextMenu.Content class="w-48">
            <ContextMenu.Item
              onclick={() => openDialog("rename", collection)}
              onkeydown={(e) => {
                if (e.key === "Enter") openDialog("rename", collection);
              }}
            >
              Rename
            </ContextMenu.Item>
            <ContextMenu.Item
              onclick={() => openDialog("color", collection)}
              onkeydown={(e) => {
                if (e.key === "Enter") openDialog("color", collection);
              }}
            >
              Change color
            </ContextMenu.Item>
            <ContextMenu.Item
              onclick={() => openDialog("delete", collection)}
              onkeydown={(e) => {
                if (e.key === "Enter") openDialog("delete", collection);
              }}
            >
              Delete
            </ContextMenu.Item>
          </ContextMenu.Content>
        </ContextMenu.Root>
      {/each}
    </div>
  {:else}
    <p class="text-sm text-muted-foreground">No collections yet</p>
  {/if}
</div>

{#if activeCollection !== null}
  <RenameCollectionDialog
    collection={activeCollection}
    isOpen={activeDialog === "rename"}
    onOpenChange={handleDialogOpenChange}
    onConfirm={(newName) => onRename(activeCollection, newName)}
    onCancel={() => {}}
  />
  <DeleteCollectionDialog
    collection={activeCollection}
    isOpen={activeDialog === "delete"}
    onOpenChange={handleDialogOpenChange}
    onConfirm={() => onDelete(activeCollection)}
    onCancel={() => {}}
  />
  <ChangeCollectionColorDialog
    collection={activeCollection}
    isOpen={activeDialog === "color"}
    onOpenChange={handleDialogOpenChange}
    onConfirm={(newColorHue) => onChangeColor(activeCollection, newColorHue)}
    onCancel={() => {}}
  />
{/if}
