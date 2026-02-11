<script lang="ts">
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import type { CollectionWithCounts } from "$lib/server/db";
  import type { Sheet } from "$lib/server/db/schema";
  import type { Collection } from "$lib/server/db/schema";
  import { ChevronLeft } from "@lucide/svelte";
  import { textBookColors } from "@/collections/utils";

  const { data } = $props<{
    data: {
      otherCollections: CollectionWithCounts[];
      collection: Collection;
      sheets: Sheet[];
    };
  }>();

  const colors = $derived(textBookColors(data.collection.colorHue));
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
      <h1 class="text-2xl font-bold tracking-tight">{data.collection.name}</h1>
      <p class="text-sm text-muted-foreground">
        {data.sheets.length} sheet{data.sheets.length !== 1 ? "s" : ""}
      </p>
    </div>
  </div>
</div>

<!-- Grid of Sheets -->
<SheetsGrid
  sheets={data.sheets}
  collections={data.otherCollections}
  collectionId={data.collection.id}
/>
