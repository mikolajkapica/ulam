<script lang="ts">
  import CollectionsGrid from "$lib/collections/Grid.svelte";
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import { BookOpen, FileText, Plus } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import { handleUpload } from "$lib/sheets/upload";
  import CreateCollectionDialog from "$lib/collections/dialogs/CreateCollectionDialog.svelte";
  import {
    createCollection,
    getDirectDescendantsOfCollection,
  } from "$lib/collections/api.remote";
  import { ROOT_COLLECTION_PATH } from "$lib/utils/constants";
  import { toast } from "svelte-sonner";

  const { data } = $props<{ data: { rootCollectionId: string } }>();

  let isCreateDialogOpen = $state(false);

  async function handleCreateCollection(name: string) {
    try {
      await createCollection({
        name,
        parentPath: ROOT_COLLECTION_PATH,
        colorHue: Math.floor(Math.random() * 360),
        createdAt: Date.now(),
      }).updates(
        getDirectDescendantsOfCollection({
          collectionPath: ROOT_COLLECTION_PATH,
        }),
      );
    } catch (error) {
      console.error("Error creating collection:", error);
      toast("Error creating collection");
    }
  }
</script>

<DropZone
  onUpload={(files) =>
    handleUpload({
      files,
      collectionId: data.rootCollectionId,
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
          onclick={() => (isCreateDialogOpen = true)}
          class="gap-2"
        >
          <Plus class="w-4 h-4" />
          New collection
        </Button>
      </div>
      <CollectionsGrid collectionPath={ROOT_COLLECTION_PATH} />
    </div>

    <!-- Sheets -->
    <div>
      <div class="flex items-center gap-3 mb-4">
        <FileText class="w-5 h-5 text-muted-foreground" />
        <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
      </div>
      <SheetsGrid collectionPath="" collectionId={data.rootCollectionId} />
    </div>
  </div>
</DropZone>

<CreateCollectionDialog
  isOpen={isCreateDialogOpen}
  onOpenChange={(v) => (isCreateDialogOpen = v)}
  onConfirm={handleCreateCollection}
  onCancel={() => {}}
/>
