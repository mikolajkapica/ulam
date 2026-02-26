<script lang="ts">
  import Card from "./card.svelte";
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import type { Collection } from "$lib/server/db/schema";

  const { collections, onRename, onDelete, onChangeColor } = $props<{
    collections: Collection[];
    onRename: (collection: Collection) => void;
    onDelete: (collection: Collection) => void;
    onChangeColor: (collection: Collection) => void;
  }>();

  function getCollectionHref(collection: Collection) {
    return `/app/${collection.path}`;
  }
</script>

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
            onclick={() => onRename(collection)}
            onkeydown={(e) => {
              if (e.key === "Enter") onRename(collection);
            }}
          >
            Rename
          </ContextMenu.Item>
          <ContextMenu.Item
            onclick={() => onChangeColor(collection)}
            onkeydown={(e) => {
              if (e.key === "Enter") onChangeColor(collection);
            }}
          >
            Change color
          </ContextMenu.Item>
          <ContextMenu.Item
            onclick={() => onDelete(collection)}
            onkeydown={(e) => {
              if (e.key === "Enter") onDelete(collection);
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
