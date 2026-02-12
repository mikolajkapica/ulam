<script lang="ts">
  import { getCollections } from "$lib/collections/api.remote";
  import { getSheetsByCollectionId } from "$lib/sheets/api.remote";
  import type { Collection, Sheet } from "$lib/server/db/schema";

  interface Props {
    collections: Collection[];
    collection: Collection;
    sheets: Sheet[];
    collectionSlug?: string;
  }

  let { data }: { data: Props } = $props();

  const collectionsQuery = getCollections();
  const collections = $derived(collectionsQuery.current ?? data.collections);
  const collection = $derived(
    collections.find((c) => c.slug === data.collectionSlug) ?? data.collection,
  );
  const collectionName = $derived(data.collection?.name);

  const sheetsQuery = $derived(
    collection ? getSheetsByCollectionId(collection.id) : null,
  );
  const sheets = $derived(sheetsQuery?.current ?? data.sheets);
  const sheetCount = $derived(sheets?.length ?? 0);
</script>

Name 1: {collectionName}
<h1 class="text-2xl font-bold tracking-tight">
  Name 2: {collectionName}
</h1>
<p class="text-sm text-muted-foreground">
  {sheetCount} sheets
</p>
