<script lang="ts">
  import CollectionsSection from "$lib/collections/Section.svelte";
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import { FileText } from "@lucide/svelte";
  import type { CollectionWithCounts } from "$lib/server/db";
  import type { Sheet } from "$lib/server/db/schema";

  const { data } = $props<{
    data: {
      sheets: Sheet[];
      collections: CollectionWithCounts[];
    };
  }>();

  let uploadHandler = $state<((files: File[]) => Promise<void>) | undefined>();
</script>

<DropZone
  onUpload={(files) => uploadHandler?.(files)}
  class="relative min-h-screen"
>
  <div class="mx-auto px-4 pt-12 pb-16 max-w-7xl">
    <CollectionsSection collections={data.collections} />
    <div class="flex items-center gap-3 mb-6">
      <FileText class="w-5 h-5 text-muted-foreground" />
      <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
    </div>
    <SheetsGrid
      sheets={data.sheets}
      collections={data.collections}
      containerClass=""
      onDrop={(upload) => (uploadHandler = upload)}
    />
  </div>
</DropZone>
