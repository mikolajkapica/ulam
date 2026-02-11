<script lang="ts">
  import SheetsSection from "$lib/components/sections/SheetsSection.svelte";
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

<SheetsSection
  sheets={data.sheets}
  collections={data.otherCollections}
  collectionId={data.collection.id}
  showRemoveFromCollection={true}
  uploadLabel="Add sheet"
  minHeightClass="min-h-[360px]"
  containerClass="mx-auto px-4 pb-16 max-w-7xl"
>
  <SheetsHeader
    slot="header"
    showCollectionHeader={true}
    collection={data.collection}
    sheetsCount={data.sheets.length}
  />
</SheetsSection>
