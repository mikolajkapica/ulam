<script lang="ts">
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import CollectionsGrid from "$lib/collections/Grid.svelte";
  import { BookOpen, ChevronLeft, FileText, Plus } from "@lucide/svelte";
  import { textBookColors } from "@/collections/utils";
  import DropZone from "@/components/DropZone.svelte";
  import { handleUpload } from "@/sheets/upload";
  import {
    getCollectionByPath,
    createCollection,
    getDirectDescendantsOfCollection,
  } from "@/collections/api.remote";
  import { getSheetsByCollectionId } from "@/sheets/api.remote";
  import { page } from "$app/state";
  import { Button } from "@/components/ui/button";
  import CreateCollectionDialog from "@/collections/dialogs/CreateCollectionDialog.svelte";
  import { toast } from "svelte-sonner";

  let collectionPath = $derived.by(() => {
    const path = page.params.collectionPath;
    if (!path) {
      throw new Error("Missing collectionPath in URL parameters");
    }
    return path;
  });

  const collection = $derived(await getCollectionByPath(collectionPath));
  const sheets = $derived(await getSheetsByCollectionId(collection.id));

  const colors = $derived(textBookColors(collection?.colorHue ?? 0));

  let isCreateDialogOpen = $state(false);

  async function handleCreateCollection(name: string) {
    try {
      await createCollection({
        name,
        parentPath: collectionPath,
        colorHue: Math.floor(Math.random() * 360),
        createdAt: Date.now(),
      }).updates(getDirectDescendantsOfCollection({ collectionPath }));
    } catch (error) {
      console.error("Error creating collection:", error);
      toast("Error creating collection");
    }
  }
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
          onclick={() => (isCreateDialogOpen = true)}
          class="gap-2"
        >
          <Plus class="w-4 h-4" />
          New collection
        </Button>
      </div>
      <CollectionsGrid {collectionPath} />
    </div>

    <!-- Sheets -->
    <div>
      <div class="flex items-center gap-3 mb-4">
        <FileText class="w-5 h-5 text-muted-foreground" />
        <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
      </div>
      <SheetsGrid {collectionPath} collectionId={collection.id} />
    </div>
  </div></DropZone
>

<CreateCollectionDialog
  isOpen={isCreateDialogOpen}
  onOpenChange={(v) => (isCreateDialogOpen = v)}
  onConfirm={handleCreateCollection}
  onCancel={() => {}}
/>
