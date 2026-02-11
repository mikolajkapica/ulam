<script lang="ts">
  import { page } from "$app/state";
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import {
    getCollectionByName,
    getCollections,
  } from "$lib/collections/api.remote";
  import { getSheetsInCollection } from "$lib/sheets/api.remote";
  import { ChevronLeft } from "@lucide/svelte";
  import { textBookColors } from "@/collections/utils";

  const name = decodeURIComponent(page.params.collectionName!);

  const collection = await getCollectionByName(name);
  const allCollections = await getCollections();
  const sheets = await getSheetsInCollection(collection.id);

  const colors = $derived.by(() => textBookColors(collection.colorHue));
</script>

<!-- Color Bar -->
<div class="h-1 w-screen" style="background-color: {colors.line}"></div>

<!-- Navigation -->
<div class="mx-auto px-4 mb-8 max-w-7xl">
  <div class="flex items-center gap-3">
    <a
      href="/"
      class="flex items-center justify-center w-10 h-10 rounded-lg bg-card border hover:bg-accent/50 transition-colors"
    >
      <ChevronLeft class="w-5 h-5" />
    </a>
    <div>
      <h1 class="text-2xl font-bold tracking-tight">{collection.name}</h1>
      <p class="text-sm text-muted-foreground">
        {sheets?.length ?? 0} sheet{sheets?.length !== 1 ? "s" : ""}
      </p>
    </div>
  </div>
</div>

<!-- Grid of Sheets -->
<SheetsGrid
  {sheets}
  collections={allCollections.filter((c) => c.id !== collection.id)}
  collectionId={collection?.id}
/>
