<script lang="ts">
  import CollectionView from "$lib/collections/CollectionView.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<CollectionView
  collections={data.collections}
  collection={data.collection}
  sheets={data.sheets}
  collectionSlug={data.collectionSlug}
/>
