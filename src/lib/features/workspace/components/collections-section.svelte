<script lang="ts">
  import Card from "$lib/features/collections/card.svelte";
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import { BookOpen, Plus } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import type { Collection } from "$lib/server/db/schema";

  let {
    collections,
    onCreate,
    onRenameRequest,
    onDeleteRequest,
    onChangeColorRequest,
  } = $props<{
    collections: Collection[];
    onCreate: () => void;
    onRenameRequest: (collection: Collection) => void;
    onDeleteRequest: (collection: Collection) => void;
    onChangeColorRequest: (collection: Collection) => void;
  }>();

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
              onclick={() => onRenameRequest(collection)}
              onkeydown={(e) => {
                if (e.key === "Enter") onRenameRequest(collection);
              }}
            >
              Rename
            </ContextMenu.Item>
            <ContextMenu.Item
              onclick={() => onChangeColorRequest(collection)}
              onkeydown={(e) => {
                if (e.key === "Enter") onChangeColorRequest(collection);
              }}
            >
              Change color
            </ContextMenu.Item>
            <ContextMenu.Item
              onclick={() => onDeleteRequest(collection)}
              onkeydown={(e) => {
                if (e.key === "Enter") onDeleteRequest(collection);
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
