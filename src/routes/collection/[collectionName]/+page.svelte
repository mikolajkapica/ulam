<script lang="ts">
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import SheetsHeader from "$lib/sheets/Header.svelte";
  import { getTextbookColorById } from "$lib/collections/constants";
  import type { CollectionWithCounts } from "$lib/server/db";
  import type { Sheet } from "$lib/server/db/schema";
  import type { Collection } from "$lib/server/db/schema";

  const { data } = $props<{
    data: {
      otherCollections: CollectionWithCounts[];
      collection: Collection;
      sheets: Sheet[];
    };
  }>();

  const colors = $derived(getTextbookColorById(data.collection.color));
</script>

<div class="h-1 w-screen" style="background-color: {colors.line}"></div>
<SheetsHeader
  className="mt-8"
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
