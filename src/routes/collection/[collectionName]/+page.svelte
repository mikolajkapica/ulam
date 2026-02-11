<script lang="ts">
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import SheetsHeader from "$lib/sheets/Header.svelte";
  import type { Collection } from "$lib/server/db/schema";
  import { getSheetsInCollection } from "$lib/sheets/api.remote";
  import { getCollections } from "$lib/collections/api.remote";
  import { getTextbookColorById } from "$lib/collections/constants";

  const { data } = $props<{
    data: {
      collection: Collection;
    };
  }>();

  const colors = $derived(getTextbookColorById(data.collection.color));
</script>

<div class="h-1 w-screen" style="background-color: {colors.line}"></div>

{#await getCollections() then allCollections}
  {#await getSheetsInCollection(data.collection.id) then sheets}
    {@const otherCollections = allCollections.filter(
      (c) => c.id !== data.collection.id,
    )}

    <SheetsHeader
      className="mt-8"
      showCollectionHeader={true}
      collection={data.collection}
      sheetsCount={sheets.length}
    />
    <SheetsGrid
      {sheets}
      collections={otherCollections}
      collectionId={data.collection.id}
      showRemoveFromCollection={true}
      uploadLabel="Add sheet"
      minHeightClass="min-h-[360px]"
      containerClass="mx-auto px-4 pb-16 max-w-7xl"
    />
  {/await}
{/await}
