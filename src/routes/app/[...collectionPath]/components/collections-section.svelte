<script lang="ts">
  import { onDestroy } from "svelte";
  import { resolve } from "$app/paths";
  import Card from "./collection-card.svelte";
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import { createSelectionGestureController } from "./selection-gesture";
  import { BookOpen, Plus } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import type { Collection } from "$lib/server/db/schema";

  let {
    collections,
    onCreate,
    onRenameRequest,
    onDeleteRequest,
    onMoveRequest,
    onChangeColorRequest,
    selectionMode,
    selectedCollectionIds,
    onEnterSelection,
    onToggleSelection,
    onClearSelection,
  } = $props<{
    collections: Collection[];
    onCreate: () => void;
    onRenameRequest: (collection: Collection) => void;
    onDeleteRequest: (collection: Collection) => void;
    onMoveRequest: (collection: Collection) => void;
    onChangeColorRequest: (collection: Collection) => void;
    selectionMode: boolean;
    selectedCollectionIds: string[];
    onEnterSelection: (collectionId: string) => void;
    onToggleSelection: (collectionId: string) => void;
    onClearSelection: () => void;
  }>();

  const selectionGesture = createSelectionGestureController({
    isSelectionMode: () => selectionMode,
    onEnterSelection: (collectionId) => onEnterSelection(collectionId),
    onToggleSelection: (collectionId) => onToggleSelection(collectionId),
  });

  function isCollectionSelected(collectionId: string) {
    return selectedCollectionIds.includes(collectionId);
  }

  function handleToggleSelectRequest(collectionId: string) {
    if (selectionMode) {
      onToggleSelection(collectionId);
      return;
    }

    onEnterSelection(collectionId);
  }

  onDestroy(() => {
    selectionGesture.destroy();
  });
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
        <a
          href={resolve(`/app/${collection.path}`)}
          class="block w-36 sm:w-40"
          onpointerdown={(event) => selectionGesture.handlePointerDown(event, collection.id)}
          onpointermove={(event) => selectionGesture.handlePointerMove(event)}
          onpointerup={selectionGesture.clearLongPressTimer}
          onpointerleave={selectionGesture.clearLongPressTimer}
          onpointercancel={selectionGesture.clearLongPressTimer}
          onclick={(event) => selectionGesture.handleClick(event, collection.id)}
          onkeydown={(event) => selectionGesture.handleKeydown(event, collection.id)}
        >
          <ContextMenu.Root>
            <ContextMenu.Trigger class="contents">
              <Card
                {collection}
                selectionMode={selectionMode}
                selected={isCollectionSelected(collection.id)}
              />
            </ContextMenu.Trigger>
            <ContextMenu.Content class="w-52">
              <ContextMenu.Item onclick={() => handleToggleSelectRequest(collection.id)}>
                {isCollectionSelected(collection.id) ? "Deselect" : "Select"}
              </ContextMenu.Item>
              {#if selectionMode}
                <ContextMenu.Separator />
                <ContextMenu.Item onclick={onClearSelection}>
                  Cancel selection
                </ContextMenu.Item>
              {:else}
                <ContextMenu.Separator />
                <ContextMenu.Item onclick={() => onRenameRequest(collection)}>
                  Rename
                </ContextMenu.Item>
                <ContextMenu.Item onclick={() => onMoveRequest(collection)}>
                  Move to collection
                </ContextMenu.Item>
                <ContextMenu.Item onclick={() => onChangeColorRequest(collection)}>
                  Change color
                </ContextMenu.Item>
                <ContextMenu.Item
                  onclick={() => onDeleteRequest(collection)}
                  variant="destructive"
                >
                  Delete
                </ContextMenu.Item>
              {/if}
            </ContextMenu.Content>
          </ContextMenu.Root>
        </a>
      {/each}
    </div>
  {:else}
    <p class="text-sm text-muted-foreground">No collections yet</p>
  {/if}
</div>
