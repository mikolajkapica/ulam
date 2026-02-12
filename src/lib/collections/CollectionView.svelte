<script lang="ts">
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import { getCollections } from "$lib/collections/api.remote";
  import { getSheetsByCollectionId } from "$lib/sheets/api.remote";
  import { ChevronLeft } from "@lucide/svelte";
  import { textBookColors } from "@/collections/utils";
  import DropZone from "@/components/DropZone.svelte";
  import { handleUpload } from "@/sheets/upload";

  const { collectionSlug } = $props<{
    collectionSlug: string;
  }>();

  const collections = $derived(await getCollections());
  const collection = $derived(
    collections.find((c) => c.slug === collectionSlug)!,
  );
  const sheets = $derived(await getSheetsByCollectionId(collection.id));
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
          {collection?.name ?? "Not found"}
        </h1>
        <p class="text-sm text-muted-foreground">
          {sheets?.length ?? 0} sheet{sheets?.length !== 1 ? "s" : ""}
        </p>
      </div>
    </div>

    <!-- Grid of Sheets -->
    {#if collection}
      <SheetsGrid {sheets} {collections} collectionSlug={collection.slug} />
    {/if}
  </div>
</DropZone>
