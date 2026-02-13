<script lang="ts">
  import Card from "./Card.svelte";
  import type { Collection } from "$lib/server/db/schema";

  const { collections } = $props<{
    collections: Collection[];
  }>();
</script>

{#if collections.length > 0}
  <div class="flex flex-wrap gap-4">
    {#each collections as collection (collection.id)}
      <Card {collection} />
    {/each}
  </div>
{:else}
  <p class="text-sm text-muted-foreground">No collections yet</p>
{/if}
