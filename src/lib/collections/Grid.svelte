<script lang="ts">
  import Card from "./Card.svelte";
  import CreateCollection from "./dialogs/CreateCollection.svelte";
  import type { Collection } from "$lib/server/db/schema";

  const { collections } = $props<{
    collections: Collection[];
  }>();

</script>


<div
  class="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
>
  {#each collections as collection (collection.id)}
    <Card {collection} />
  {/each}
</div>
