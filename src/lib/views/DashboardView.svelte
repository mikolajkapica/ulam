<script lang="ts">
  import CollectionsGrid from "$lib/collections/Grid.svelte";
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import { BookOpen, FileText, Plus } from "@lucide/svelte";
  import { getStandaloneSheets } from "$lib/sheets/api.remote";
  import { getCollections } from "$lib/collections/api.remote";
  import { Button } from "@/components/ui/button";
  import { handleUpload } from "@/sheets/upload";
  import CreateCollectionDialog from "@/collections/dialogs/CreateCollectionDialog.svelte";

  let data = $props<{
    sheets: Awaited<ReturnType<typeof getStandaloneSheets>>;
    collections: Awaited<ReturnType<typeof getCollections>>;
  }>();

  const sheetsQuery = getStandaloneSheets();
  const collectionsQuery = getCollections();

  const sheets = $derived(sheetsQuery.current ?? data.sheets);
  const collections = $derived(collectionsQuery.current ?? data.collections);

  let createCollectionDialog: { open(): void } | undefined;
</script>

<DropZone onUpload={handleUpload} class="relative min-h-screen">
  <div class="mx-auto px-4 pt-12 pb-16 max-w-7xl space-y-6">
    <!-- Collections -->
    <div>
      <div class="flex items-center justify-between mb-6">
        <div class="flex items-center gap-3">
          <BookOpen class="w-5 h-5 text-muted-foreground" />
          <h2 class="text-lg font-semibold tracking-tight">Collections</h2>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onclick={() => createCollectionDialog?.open()}
          class="gap-2"
        >
          <Plus class="w-4 h-4" />
          New collection
        </Button>
      </div>
      <CollectionsGrid {collections} />
    </div>

    <!-- Sheets -->
    <div>
      <div class="flex items-center gap-3 mb-6">
        <FileText class="w-5 h-5 text-muted-foreground" />
        <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
      </div>
      <SheetsGrid {sheets} {collections} collectionSlug={null} />
    </div>
  </div>
</DropZone>

<CreateCollectionDialog bind:this={createCollectionDialog} />
