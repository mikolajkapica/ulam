<script lang="ts">
  import CollectionsSection from "$lib/collections/Section.svelte";
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import { getCollections } from "$lib/collections/api.remote";
  import { getStandaloneSheets } from "$lib/sheets/api.remote";
  import { FileText } from "@lucide/svelte";

  let uploadHandler = $state<((files: File[]) => Promise<void>) | undefined>();
</script>

{#await getCollections() then collections}
  {#await getStandaloneSheets() then sheets}
    <DropZone
      onUpload={(files) => uploadHandler?.(files)}
      class="relative min-h-screen"
    >
      <div class="mx-auto px-4 pt-12 pb-16 max-w-7xl">
        <CollectionsSection />
        <div class="flex items-center gap-3 mb-6">
          <FileText class="w-5 h-5 text-muted-foreground" />
          <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
        </div>
        <SheetsGrid
          {sheets}
          {collections}
          containerClass=""
          onDrop={(upload) => (uploadHandler = upload)}
        />
      </div>
    </DropZone>
  {/await}
{/await}
