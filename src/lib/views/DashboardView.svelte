<script lang="ts">
  import Card from "$lib/collections/Card.svelte";
  import { getCollections } from "$lib/collections/api.remote";

  let data = $props<{
    collections: Awaited<ReturnType<typeof getCollections>>;
  }>();

  const collectionsQuery = getCollections();
  const collections = $derived(collectionsQuery.current ?? data.collections);
</script>

{#each collections as collection (collection.id)}
  <Card {collection} />
{/each}
