<script lang="ts">
  import { page } from "$app/state";
  import CollectionView from "$lib/collections/CollectionView.svelte";

  const collectionSlug = page.params.collectionSlug!;
</script>

<CollectionView {collectionSlug} />
