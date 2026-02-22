<script lang="ts">
  import DropZone from "$lib/components/DropZone.svelte";
  import CollectionsSection from "$lib/components/sections/CollectionsSection.svelte";
  import SheetsSection from "$lib/components/sections/SheetsSection.svelte";
  import { handleUpload } from "@/sheets/upload";
  import CreateCollectionDialog from "@/collections/dialogs/CreateCollectionDialog.svelte";
  import {
    createCollection,
    getDirectDescendantsOfCollection,
  } from "@/collections/api.remote";
  import {
    ROOT_COLLECTION_ID,
    ROOT_COLLECTION_PATH,
  } from "$lib/utils/constants";
  import { runRemoteAction } from "$lib/utils";

  let isCreateDialogOpen = $state(false);

  async function handleCreateCollection(name: string) {
    await runRemoteAction({
      errorMessage: "Error creating collection",
      action: () =>
        createCollection({
          name,
          parentPath: ROOT_COLLECTION_PATH,
          colorHue: Math.floor(Math.random() * 360),
          createdAt: Date.now(),
        }).updates(
          getDirectDescendantsOfCollection({
            collectionPath: ROOT_COLLECTION_PATH,
          }),
        ),
    });
  }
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

    <CollectionsSection
      collectionPath={ROOT_COLLECTION_PATH}
      onCreate={() => (isCreateDialogOpen = true)}
    />

    <SheetsSection collectionPath="" collectionId={ROOT_COLLECTION_ID} />
  </div>
</DropZone>

<CreateCollectionDialog
  isOpen={isCreateDialogOpen}
  onOpenChange={(v) => (isCreateDialogOpen = v)}
  onConfirm={handleCreateCollection}
  onCancel={() => {}}
/>
