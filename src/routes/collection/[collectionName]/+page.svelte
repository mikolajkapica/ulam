<script lang="ts">
  import SheetsGrid from "$lib/components/sections/SheetsGrid.svelte";
  import SheetsHeader from "$lib/components/sections/SheetsHeader.svelte";
  import type { Collection } from "$lib/db/schema";
  import { getSheetsInCollection } from "$lib/remote/sheets.remote";
  import { getCollections } from "$lib/remote/collections.remote";

  const { data } = $props<{
    data: {
      collection: Collection;
    };
  }>();
</script>

{#await getCollections() then allCollections}
  {#await getSheetsInCollection(data.collection.id) then sheets}
    {@const otherCollections = allCollections.filter(
      (c) => c.id !== data.collection.id,
    )}

    <SheetsHeader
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
