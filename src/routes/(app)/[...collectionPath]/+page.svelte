<script lang="ts">
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import CollectionsGrid from "$lib/collections/Grid.svelte";
  import { BookOpen, ChevronLeft, FileText, Plus } from "@lucide/svelte";
  import { textBookColors } from "@/collections/utils";
  import DropZone from "@/components/DropZone.svelte";
  import { handleUpload } from "@/sheets/upload";
  import {
    getCollectionByPath,
    getDirectDescendantsOfCollection,
  } from "@/collections/api.remote";
  import { getSheetsByCollectionId } from "@/sheets/api.remote";
  import { page } from "$app/state";
  import { Button } from "@/components/ui/button";
  import CreateCollectionDialog from "@/collections/dialogs/CreateCollectionDialog.svelte";

  let collectionPath = $derived.by(() => {
    const path = page.params.collectionPath;
    if (!path) {
      throw new Error("Missing collectionPath in URL parameters");
    }
    return path;
  });

  const descendants = $derived(
    await getDirectDescendantsOfCollection({ collectionPath }),
  );
  const collection = $derived(await getCollectionByPath(collectionPath));
  const sheets = $derived(await getSheetsByCollectionId(collection.id));

  const colors = $derived(textBookColors(collection?.colorHue ?? 0));

  let createCollectionDialog: { open(): void } | undefined;
</script>

<DropZone
  onUpload={(files) => handleUpload({ files, collectionId: collection.id })}
  class="relative min-h-screen"
>
  <!-- Color Bar -->
  <div class="h-1 w-screen mb-8" style="background-color: {colors.line}"></div>

  <div class="mx-auto px-4 max-w-7xl space-y-8">
    <!-- Navigation -->
    <div class="flex items-center gap-3">
      <a
        href="/{collectionPath.split('/').slice(0, -1).join('/')}"
        class="flex items-center justify-center w-10 h-10 rounded-lg bg-card border hover:bg-accent/50 transition-colors"
      >
        <ChevronLeft class="w-5 h-5" />
      </a>
      <div>
        <h1 class="text-2xl font-bold tracking-tight">
          {collection.name}
        </h1>
        <p class="text-sm text-muted-foreground">
          {sheets?.length ?? 0} sheet{sheets?.length !== 1 ? "s" : ""}
        </p>
      </div>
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
      <CollectionsGrid collections={descendants} />
    </div>

    <!-- Sheets -->
    <div>
      <div class="flex items-center gap-3 mb-4">
        <FileText class="w-5 h-5 text-muted-foreground" />
        <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
      </div>
      <SheetsGrid {sheets} {collectionPath} />
    </div>
  </div></DropZone
>

<CreateCollectionDialog bind:this={createCollectionDialog} {collectionPath} />
