<script lang="ts">
  import DropZone from "$lib/components/drop-zone.svelte";
  import CollectionsSection from "$lib/features/workspace/components/collections-section.svelte";
  import SheetsSection from "$lib/features/workspace/components/sheets-section.svelte";
  import { handleUpload } from "$lib/features/sheets/upload";
  import CreateCollectionDialog from "$lib/features/collections/dialogs/create-collection-dialog.svelte";
  import {
    getAppRootCollectionId,
    getAppViewer,
  } from "$lib/features/app/api.remote";
  import {
    createCollection,
    getDirectDescendantsOfCollection,
  } from "$lib/features/collections/api.remote";
  import { ROOT_COLLECTION_PATH } from "$lib/utils/constants";
  import { runRemoteAction } from "$lib/utils";
  import { useDialogState } from "./runes/use-dialog-state.svelte";
  import UserMenu from "$lib/features/account/components/user-menu.svelte";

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
    <div class="flex items-center justify-between gap-4">
      <div class="min-w-0">
        <h1 class="text-3xl font-bold tracking-tight">Ulam</h1>
      </div>
      <UserMenu {user} />
    </div>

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
