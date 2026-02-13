<script lang="ts">
  import CollectionsGrid from "$lib/collections/Grid.svelte";
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import { BookOpen, FileText, Plus } from "@lucide/svelte";
  import { getSheetsByCollectionId } from "$lib/sheets/api.remote";
  import { getDirectDescendantsOfCollection } from "$lib/collections/api.remote";
  import { Button } from "@/components/ui/button";
  import { handleUpload } from "@/sheets/upload";
  import CreateCollectionDialog from "@/collections/dialogs/CreateCollectionDialog.svelte";
  import { ROOT_COLLECTION_ID, ROOT_COLLECTION_PATH } from "@/constants";

  const collections = $derived(
    await getDirectDescendantsOfCollection({
      collectionPath: ROOT_COLLECTION_PATH,
    }),
  );
  const sheets = $derived(await getSheetsByCollectionId(ROOT_COLLECTION_ID));

  let createCollectionDialog: { open(): void } | undefined;
</script>

<DropZone
  onUpload={(files) =>
    handleUpload({
      files,
      collectionId: "root",
    })}
  class="relative min-h-screen"
>
  <div class="mx-auto px-4 max-w-7xl space-y-8 my-8">
    <!-- Header -->
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Ulam</h1>
    </div>

    <!-- Collections -->
    <div>
      <div class="flex items-center justify-between mb-4">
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
      <div class="flex items-center gap-3 mb-4">
        <FileText class="w-5 h-5 text-muted-foreground" />
        <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
      </div>
      <SheetsGrid {sheets} collectionPath="" />
    </div>
  </div>
</DropZone>

<CreateCollectionDialog bind:this={createCollectionDialog} collectionPath="" />
