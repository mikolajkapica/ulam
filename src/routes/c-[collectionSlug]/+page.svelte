<script lang="ts">
  import CollectionView from "$lib/collections/CollectionView.svelte";
  import type { Collection, Sheet } from "@/server/db/schema";

  let { data } = $props<{
    collections: Collection[];
    collection?: Collection | null;
    sheets: Sheet[];
    collectionSlug?: string;
  }>();
</script>

<CollectionView
  collections={data.collections}
  collection={data.collection}
  sheets={data.sheets}
  collectionSlug={data.collectionSlug}
/>
