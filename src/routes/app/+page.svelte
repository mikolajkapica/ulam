<script lang="ts">
  import DropZone from "$lib/components/DropZone.svelte";
  import AppUserHeader from "$lib/components/AppUserHeader.svelte";
  import CollectionsSection from "$lib/components/sections/CollectionsSection.svelte";
  import SheetsSection from "$lib/components/sections/SheetsSection.svelte";
  import { handleUpload } from "$lib/sheets/upload";
  import CreateCollectionDialog from "$lib/collections/dialogs/CreateCollectionDialog.svelte";
  import {
    createCollection,
    getDirectDescendantsOfCollection,
  } from "$lib/collections/api.remote";
  import { getAppRootCollectionId, getAppViewer } from "$lib/app/api.remote";
  import { ROOT_COLLECTION_PATH } from "$lib/utils/constants";
  import { runRemoteAction } from "$lib/utils";
  import { useDialogState } from "./runes/useDialogState.svelte";

  const user = $derived(await getAppViewer());

  const rootCollectionId = $derived(await getAppRootCollectionId());
  const createCollectionDialog = useDialogState();

  async function handleCreateCollection(name: string) {
    const colorHue = Math.floor(Math.random() * 360);

    await runRemoteAction({
      errorMessage: "Error creating collection",
      action: () =>
        createCollection({
          name,
          parentPath: ROOT_COLLECTION_PATH,
          colorHue,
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
  onUpload={(files) => handleUpload({ files, collectionId: rootCollectionId })}
  class="relative min-h-screen"
>
  <div class="mx-auto px-4 max-w-7xl space-y-8 my-8">
    <AppUserHeader {user}>
      <h1 class="text-3xl font-bold tracking-tight">Ulam</h1>
    </AppUserHeader>

    <CollectionsSection
      collectionPath={ROOT_COLLECTION_PATH}
      onCreate={createCollectionDialog.open}
    />

    <SheetsSection collectionPath="" collectionId={rootCollectionId} />
  </div>
</DropZone>

<CreateCollectionDialog
  isOpen={createCollectionDialog.state.isOpen}
  onOpenChange={createCollectionDialog.onOpenChange}
  onConfirm={handleCreateCollection}
  onCancel={() => {}}
/>
