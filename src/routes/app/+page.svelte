<script lang="ts">
  import DropZone from "$lib/components/drop-zone.svelte";
  import CollectionsSection from "$lib/features/workspace/components/collections-section.svelte";
  import SheetsSection from "$lib/features/workspace/components/sheets-section.svelte";
  import { handleUpload } from "$lib/features/sheets/upload";
  import {
    deleteSheet,
    getSheetsByCollectionId,
    updateSheet,
  } from "$lib/features/sheets/api.remote";
  import RenameSheetDialog from "$lib/features/sheets/dialogs/rename-sheet-dialog.svelte";
  import DeleteSheetDialog from "$lib/features/sheets/dialogs/delete-sheet-dialog.svelte";
  import MoveSheetDialog from "$lib/features/sheets/dialogs/move-sheet-dialog.svelte";
  import CreateCollectionDialog from "$lib/features/collections/dialogs/create-collection-dialog.svelte";
  import RenameCollectionDialog from "$lib/features/collections/dialogs/rename-collection-dialog.svelte";
  import DeleteCollectionDialog from "$lib/features/collections/dialogs/delete-collection-dialog.svelte";
  import ChangeCollectionColorDialog from "$lib/features/collections/dialogs/change-collection-color-dialog.svelte";
  import {
    getAppRootCollectionId,
    getAppViewer,
  } from "$lib/features/app/api.remote";
  import {
    createCollection,
    deleteCollection,
    getCollections,
    getDirectDescendantsOfCollection,
    updateCollection,
  } from "$lib/features/collections/api.remote";
  import { ROOT_COLLECTION_PATH } from "$lib/utils/constants";
  import { runRemoteAction } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import type { Collection, Sheet } from "$lib/server/db/schema";
  import { useDialogState } from "./runes/use-dialog-state.svelte";
  import UserMenu from "$lib/features/account/components/user-menu.svelte";

  const user = $derived(await getAppViewer());
  const rootCollectionId = $derived(await getAppRootCollectionId());
  const stableCollectionId = $derived(
    typeof rootCollectionId === "string" && rootCollectionId.length > 0
      ? rootCollectionId
      : null,
  );
  const sheetsRequest = $derived(
    stableCollectionId === null ? null : getSheetsByCollectionId(stableCollectionId),
  );
  const sheets = $derived(
    (Array.isArray(await sheetsRequest) ? await sheetsRequest : []) as Sheet[],
  );
  const collections = $derived(await getCollections());
  const directCollections = $derived(
    await getDirectDescendantsOfCollection({
      collectionPath: ROOT_COLLECTION_PATH,
    }),
  );

  const createCollectionDialog = useDialogState();
  type ActiveSheetDialog = "rename" | "delete" | "move";
  type ActiveCollectionDialog = "rename" | "delete" | "color";
  let activeSheet: Sheet | null = $state(null);
  let activeSheetDialog = $state<ActiveSheetDialog | null>(null);
  let activeCollection: Collection | null = $state(null);
  let activeCollectionDialog = $state<ActiveCollectionDialog | null>(null);
  let uploading = $state(false);

  usePollingRefresh({
    shouldPoll: () =>
      stableCollectionId !== null &&
      sheets.some((sheet) => sheet.state === "processing"),
    refresh: () => {
      sheetsRequest?.refresh();
    },
  });

  async function handleSheetUpload(files: File[]) {
    if (stableCollectionId === null || files.length === 0) {
      return;
    }

    uploading = true;
    try {
      await handleUpload({ files, collectionId: stableCollectionId });
    } finally {
      uploading = false;
    }
  }

  async function handleRenameSheet(sheet: Sheet, newName: string) {
    if (stableCollectionId === null) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error renaming sheet",
      action: () =>
        updateSheet({
          id: sheet.id,
          oldCollectionId: sheet.collectionId,
          newName,
        }).updates(getSheetsByCollectionId(stableCollectionId)),
    });
  }

  async function handleDeleteSheet(sheet: Sheet) {
    if (stableCollectionId === null || !sheet.collectionId) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error deleting sheet",
      action: () =>
        deleteSheet({
          id: sheet.id,
          collectionId: sheet.collectionId,
        }).updates(getSheetsByCollectionId(stableCollectionId)),
    });
  }

  async function handleMoveSheet(sheet: Sheet, newCollectionId: string) {
    if (stableCollectionId === null) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error moving sheet",
      action: () =>
        updateSheet({
          id: sheet.id,
          oldCollectionId: sheet.collectionId,
          newCollectionId,
        }).updates(getSheetsByCollectionId(stableCollectionId)),
    });
  }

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

  async function handleRenameCollection(collection: Collection, newName: string) {
    await runRemoteAction({
      errorMessage: "Error renaming collection",
      action: () =>
        updateCollection({
          id: collection.id,
          newName,
        }).updates(
          getDirectDescendantsOfCollection({
            collectionPath: ROOT_COLLECTION_PATH,
          }),
        ),
    });
  }

  async function handleDeleteCollection(collection: Collection) {
    await runRemoteAction({
      errorMessage: "Error deleting collection",
      action: () =>
        deleteCollection({
          id: collection.id,
        }).updates(
          getDirectDescendantsOfCollection({
            collectionPath: ROOT_COLLECTION_PATH,
          }),
        ),
    });
  }

  async function handleChangeCollectionColor(
    collection: Collection,
    newColorHue: number,
  ) {
    await runRemoteAction({
      errorMessage: "Error changing collection color",
      action: () =>
        updateCollection({
          id: collection.id,
          newColorHue,
        }).updates(
          getDirectDescendantsOfCollection({
            collectionPath: ROOT_COLLECTION_PATH,
          }),
        ),
    });
  }

  function openSheetDialog(dialog: ActiveSheetDialog, sheet: Sheet) {
    activeSheet = sheet;
    activeSheetDialog = dialog;
  }

  function onSheetDialogOpenChange(isOpen: boolean) {
    if (!isOpen) {
      activeSheet = null;
      activeSheetDialog = null;
    }
  }

  function openCollectionDialog(
    dialog: ActiveCollectionDialog,
    collection: Collection,
  ) {
    activeCollection = collection;
    activeCollectionDialog = dialog;
  }

  function onCollectionDialogOpenChange(isOpen: boolean) {
    if (!isOpen) {
      activeCollection = null;
      activeCollectionDialog = null;
    }
  }
</script>

<DropZone
  onUpload={handleSheetUpload}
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
      collections={directCollections}
      onCreate={createCollectionDialog.open}
      onRenameRequest={(collection) => openCollectionDialog("rename", collection)}
      onDeleteRequest={(collection) => openCollectionDialog("delete", collection)}
      onChangeColorRequest={(collection) =>
        openCollectionDialog("color", collection)}
    />

    <SheetsSection
      collectionPath=""
      {sheets}
      {uploading}
      onUpload={handleSheetUpload}
      onRenameRequest={(sheet) => openSheetDialog("rename", sheet)}
      onDeleteRequest={(sheet) => openSheetDialog("delete", sheet)}
      onMoveRequest={(sheet) => openSheetDialog("move", sheet)}
    />
  </div>
</DropZone>

<CreateCollectionDialog
  isOpen={createCollectionDialog.state.isOpen}
  onOpenChange={createCollectionDialog.onOpenChange}
  onConfirm={handleCreateCollection}
  onCancel={() => {}}
/>

{#if activeCollection !== null}
  <RenameCollectionDialog
    collection={activeCollection}
    isOpen={activeCollectionDialog === "rename"}
    onOpenChange={onCollectionDialogOpenChange}
    onConfirm={(newName) => handleRenameCollection(activeCollection!, newName)}
    onCancel={() => {}}
  />
  <DeleteCollectionDialog
    collection={activeCollection}
    isOpen={activeCollectionDialog === "delete"}
    onOpenChange={onCollectionDialogOpenChange}
    onConfirm={() => handleDeleteCollection(activeCollection!)}
    onCancel={() => {}}
  />
  <ChangeCollectionColorDialog
    collection={activeCollection}
    isOpen={activeCollectionDialog === "color"}
    onOpenChange={onCollectionDialogOpenChange}
    onConfirm={(newColorHue) =>
      handleChangeCollectionColor(activeCollection!, newColorHue)}
    onCancel={() => {}}
  />
{/if}

{#if activeSheet !== null}
  <RenameSheetDialog
    sheet={activeSheet}
    isOpen={activeSheetDialog === "rename"}
    onOpenChange={onSheetDialogOpenChange}
    onConfirm={(newName) => handleRenameSheet(activeSheet!, newName)}
    onCancel={() => {}}
  />
  <DeleteSheetDialog
    sheet={activeSheet}
    isOpen={activeSheetDialog === "delete"}
    onOpenChange={onSheetDialogOpenChange}
    onConfirm={() => handleDeleteSheet(activeSheet!)}
    onCancel={() => {}}
  />
  <MoveSheetDialog
    sheet={activeSheet}
    {collections}
    isOpen={activeSheetDialog === "move"}
    onOpenChange={onSheetDialogOpenChange}
    onConfirm={(newCollectionId) =>
      handleMoveSheet(activeSheet!, newCollectionId)}
    onCancel={() => {}}
  />
{/if}
