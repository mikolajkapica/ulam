<script lang="ts">
  import { page } from "$app/state";
  import { getCollections } from "$lib/collections/api.remote";
  import { getStandaloneSheets } from "$lib/sheets/api.remote";
  import CollectionView from "$lib/collections/CollectionView.svelte";

  const collectionSlug = page.params.collectionSlugs!;
  const collections = $derived(await getCollections());
  const sheets = $derived(await getStandaloneSheets());
  const collection = $derived(
    collections.find((c) => c.slug === collectionSlug)!,
  );
</script>

<CollectionView {collections} {collection} {sheets} {collectionSlug} />
