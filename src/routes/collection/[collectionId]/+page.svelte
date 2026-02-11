<script lang="ts">
  import SheetsGrid from "$lib/components/sections/SheetsGrid.svelte";
  import SheetsHeader from "$lib/components/sections/SheetsHeader.svelte";
  import {
    type SheetWithCount,
    type Collection,
    type CollectionWithCounts,
  } from "$lib/api";

  const { data } = $props<{
    data: {
      collection: Collection;
      sheets: SheetWithCount[];
      otherCollections: CollectionWithCounts[];
    };
  }>();
</script>

<SheetsHeader
  showCollectionHeader={true}
  collection={data.collection}
  sheetsCount={data.sheets.length}
/>
<SheetsGrid
  sheets={data.sheets}
  collections={data.otherCollections}
  collectionId={data.collection.id}
  showRemoveFromCollection={true}
  uploadLabel="Add sheet"
  minHeightClass="min-h-[360px]"
  containerClass="mx-auto px-4 pb-16 max-w-7xl"
/>
