<script lang="ts">
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import { getCollections } from "$lib/collections/api.remote";
  import { getSheetsByCollectionId } from "$lib/sheets/api.remote";
  import { ChevronLeft } from "@lucide/svelte";
  import { textBookColors } from "@/collections/utils";
  import DropZone from "@/components/DropZone.svelte";
  import { handleUpload } from "@/sheets/upload";
  import type { Collection, Sheet } from "$lib/server/db/schema";

  let data = $props<{
    collections: Collection[];
    collection?: Collection | null;
    sheets: Sheet[];
    collectionSlug?: string;
  }>();

  console.log(data);

  const collectionsQuery = getCollections();
  const collections = $derived(
    collectionsQuery.current ?? data.collections ?? [],
  );
  const collection = $derived(
    collections.find((c: Collection) => c.slug === data.collectionSlug),
  );

  const sheetsQuery = $derived(
    collection ? getSheetsByCollectionId(collection.id) : null,
  );
  const sheets = $derived(sheetsQuery?.current ?? data.sheets);

  const colors = $derived(textBookColors(collection?.colorHue ?? 0));
</script>

<DropZone onUpload={handleUpload} class="relative min-h-screen">
  <!-- Color Bar -->
  <div class="h-1 w-screen" style="background-color: {colors.line}"></div>

  <div class="mx-auto px-4 my-8 max-w-7xl space-y-6">
    <!-- Navigation -->
    <div class="flex items-center gap-3">
      <a
        href="/"
        class="flex items-center justify-center w-10 h-10 rounded-lg bg-card border hover:bg-accent/50 transition-colors"
      >
        <ChevronLeft class="w-5 h-5" />
      </a>
      <div>
        <h1 class="text-2xl font-bold tracking-tight">
          {collection.name}
        </h1>
        <p class="text-sm text-muted-foreground">
          {sheets.length ?? 0} sheet{sheets.length !== 1 ? "s" : ""}
        </p>
      </div>
    </div>

    <!-- Grid of Sheets -->
    {#if sheets}
      <SheetsGrid
        {sheets}
        collections={collectionsQuery.current ?? collections}
        collectionSlug={collection?.slug ?? null}
      />
    {/if}
  </div>
</DropZone>
