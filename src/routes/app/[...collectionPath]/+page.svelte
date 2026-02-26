<script lang="ts">
  import { page } from "$app/state";
  import CollectionsSection from "$lib/features/workspace/components/collections-section.svelte";
  import SheetsSection from "$lib/features/workspace/components/sheets-section.svelte";
  import DropZone from "$lib/components/drop-zone.svelte";
  import { getAppViewer } from "$lib/features/app/api.remote";
  import { handleUpload } from "$lib/features/sheets/upload";
  import {
    deleteSheet,
    getSheetsByCollectionId,
    updateSheet,
  } from "$lib/features/sheets/api.remote";
  import RenameSheetDialog from "$lib/features/sheets/dialogs/rename-sheet-dialog.svelte";
  import DeleteSheetDialog from "$lib/features/sheets/dialogs/delete-sheet-dialog.svelte";
  import MoveSheetDialog from "$lib/features/sheets/dialogs/move-sheet-dialog.svelte";
  import {
    createCollection,
    deleteCollection,
    getCollectionByPath,
    getCollections,
    getDirectDescendantsOfCollection,
    updateCollection,
  } from "$lib/features/collections/api.remote";
  import { textBookColors } from "$lib/features/collections/utils";
  import CreateCollectionDialog from "$lib/features/collections/dialogs/create-collection-dialog.svelte";
  import RenameCollectionDialog from "$lib/features/collections/dialogs/rename-collection-dialog.svelte";
  import DeleteCollectionDialog from "$lib/features/collections/dialogs/delete-collection-dialog.svelte";
  import ChangeCollectionColorDialog from "$lib/features/collections/dialogs/change-collection-color-dialog.svelte";
  import { runRemoteAction } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import type { Collection, Sheet } from "$lib/server/db/schema";
  import WorkspaceHeader from "./components/workspace-header.svelte";

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const isRootPath = $derived(collectionPath === "");
  const collection = $derived(await getCollectionByPath({ collectionPath }));
  const collectionId = $derived(
    typeof collection?.id === "string" && collection.id.length > 0
      ? collection.id
      : null,
  );
  const sheetsRequest = $derived(
    collectionId === null ? null : getSheetsByCollectionId(collectionId),
  );
  const sheets = $derived(
    (Array.isArray(await sheetsRequest) ? await sheetsRequest : []) as Sheet[],
  );
  const collections = $derived(await getCollections());
  const directCollections = $derived(
    await getDirectDescendantsOfCollection({ collectionPath }),
  );
  const colors = $derived(textBookColors(collection?.colorHue ?? 0));
  type DialogState =
    | { kind: null }
    | { kind: "createCollection" }
    | { kind: "renameCollection"; collection: Collection }
    | { kind: "deleteCollection"; collection: Collection }
    | { kind: "changeCollectionColor"; collection: Collection }
    | { kind: "renameSheet"; sheet: Sheet }
    | { kind: "deleteSheet"; sheet: Sheet }
    | { kind: "moveSheet"; sheet: Sheet };
  let dialog = $state<DialogState>({ kind: null });
  let uploading = $state(false);

  usePollingRefresh({
    shouldPoll: () =>
      collectionId !== null &&
      sheets.some((sheet) => sheet.state === "processing"),
    refresh: () => {
      sheetsRequest?.refresh();
    },
  });

  async function handleSheetUpload(files: File[]) {
    if (collectionId === null || files.length === 0) {
      return;
    }

    uploading = true;
    try {
      await handleUpload({ files, collectionId });
    } finally {
      uploading = false;
    }
  }

  async function handleRenameSheet(sheet: Sheet, newName: string) {
    if (collectionId === null) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error renaming sheet",
      action: () =>
        updateSheet({
          id: sheet.id,
          oldCollectionId: sheet.collectionId,
          newName,
        }).updates(getSheetsByCollectionId(collectionId)),
    });
  }

  async function handleDeleteSheet(sheet: Sheet) {
    if (collectionId === null || !sheet.collectionId) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error deleting sheet",
      action: () =>
        deleteSheet({
          id: sheet.id,
          collectionId: sheet.collectionId,
        }).updates(getSheetsByCollectionId(collectionId)),
    });
  }

  async function handleMoveSheet(sheet: Sheet, newCollectionId: string) {
    if (collectionId === null) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error moving sheet",
      action: () =>
        updateSheet({
          id: sheet.id,
          oldCollectionId: sheet.collectionId,
          newCollectionId,
        }).updates(getSheetsByCollectionId(collectionId)),
    });
  }

  async function handleCreateCollection(name: string) {
    await runRemoteAction({
      errorMessage: "Error creating collection",
      action: () =>
        createCollection({
          name,
          parentPath: collectionPath,
          colorHue: Math.floor(Math.random() * 360),
          createdAt: Date.now(),
        }).updates(getDirectDescendantsOfCollection({ collectionPath })),
    });
  }

  async function handleRenameCollection(
    collection: Collection,
    newName: string,
  ) {
    await runRemoteAction({
      errorMessage: "Error renaming collection",
      action: () =>
        updateCollection({
          id: collection.id,
          newName,
        }).updates(getDirectDescendantsOfCollection({ collectionPath })),
    });
  }

  async function handleDeleteCollection(collection: Collection) {
    await runRemoteAction({
      errorMessage: "Error deleting collection",
      action: () =>
        deleteCollection({
          id: collection.id,
        }).updates(getDirectDescendantsOfCollection({ collectionPath })),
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
        }).updates(getDirectDescendantsOfCollection({ collectionPath })),
    });
  }

  function openCreateCollectionDialog() {
    dialog = { kind: "createCollection" };
  }

  function openRenameCollectionDialog(collection: Collection) {
    dialog = { kind: "renameCollection", collection };
  }

  function openDeleteCollectionDialog(collection: Collection) {
    dialog = { kind: "deleteCollection", collection };
  }

  function openChangeCollectionColorDialog(collection: Collection) {
    dialog = { kind: "changeCollectionColor", collection };
  }

  function openRenameSheetDialog(sheet: Sheet) {
    dialog = { kind: "renameSheet", sheet };
  }

  function openDeleteSheetDialog(sheet: Sheet) {
    dialog = { kind: "deleteSheet", sheet };
  }

  function openMoveSheetDialog(sheet: Sheet) {
    dialog = { kind: "moveSheet", sheet };
  }

  function onDialogOpenChange(isOpen: boolean) {
    if (!isOpen) {
      dialog = { kind: null };
    }
  }

  function confirmRenameCollection(newName: string) {
    if (dialog.kind !== "renameCollection") {
      return;
    }
    return handleRenameCollection(dialog.collection, newName);
  }

  function confirmDeleteCollection() {
    if (dialog.kind !== "deleteCollection") {
      return;
    }
    return handleDeleteCollection(dialog.collection);
  }

  function confirmChangeCollectionColor(newColorHue: number) {
    if (dialog.kind !== "changeCollectionColor") {
      return;
    }
    return handleChangeCollectionColor(dialog.collection, newColorHue);
  }

  function confirmRenameSheet(newName: string) {
    if (dialog.kind !== "renameSheet") {
      return;
    }
    return handleRenameSheet(dialog.sheet, newName);
  }

  function confirmDeleteSheet() {
    if (dialog.kind !== "deleteSheet") {
      return;
    }
    return handleDeleteSheet(dialog.sheet);
  }

  function confirmMoveSheet(newCollectionId: string) {
    if (dialog.kind !== "moveSheet") {
      return;
    }
    return handleMoveSheet(dialog.sheet, newCollectionId);
  }

  const viewer = $derived(await getAppViewer());
  const user = $derived(viewer);
</script>

<DropZone onUpload={handleSheetUpload} class="relative min-h-screen">
  {#if !isRootPath}
    <!-- Color Bar -->
    <div
      class="h-1 w-screen mb-8"
      style="background-color: {colors.line}"
    ></div>
  {/if}

  <div class="mx-auto px-4 max-w-7xl space-y-8" class:my-8={isRootPath}>
    <WorkspaceHeader
      {isRootPath}
      {collectionPath}
      collectionName={collection.name}
      sheetCount={sheets.length}
      {user}
    />

    <CollectionsSection
      collections={directCollections}
      onCreate={openCreateCollectionDialog}
      onRenameRequest={openRenameCollectionDialog}
      onDeleteRequest={openDeleteCollectionDialog}
      onChangeColorRequest={openChangeCollectionColorDialog}
    />

    <SheetsSection
      {collectionPath}
      {sheets}
      {uploading}
      onUpload={handleSheetUpload}
      onRenameRequest={openRenameSheetDialog}
      onDeleteRequest={openDeleteSheetDialog}
      onMoveRequest={openMoveSheetDialog}
    />
  </div></DropZone
>

<CreateCollectionDialog
  isOpen={dialog.kind === "createCollection"}
  onOpenChange={onDialogOpenChange}
  onConfirm={handleCreateCollection}
  onCancel={() => {}}
/>

{#if dialog.kind === "renameCollection"}
  <RenameCollectionDialog
    collection={dialog.collection}
    isOpen={true}
    onOpenChange={onDialogOpenChange}
    onConfirm={confirmRenameCollection}
    onCancel={() => {}}
  />
{/if}

{#if dialog.kind === "deleteCollection"}
  <DeleteCollectionDialog
    collection={dialog.collection}
    isOpen={true}
    onOpenChange={onDialogOpenChange}
    onConfirm={confirmDeleteCollection}
    onCancel={() => {}}
  />
{/if}

{#if dialog.kind === "changeCollectionColor"}
  <ChangeCollectionColorDialog
    collection={dialog.collection}
    isOpen={true}
    onOpenChange={onDialogOpenChange}
    onConfirm={confirmChangeCollectionColor}
    onCancel={() => {}}
  />
{/if}

{#if dialog.kind === "renameSheet"}
  <RenameSheetDialog
    sheet={dialog.sheet}
    isOpen={true}
    onOpenChange={onDialogOpenChange}
    onConfirm={confirmRenameSheet}
    onCancel={() => {}}
  />
{/if}

{#if dialog.kind === "deleteSheet"}
  <DeleteSheetDialog
    sheet={dialog.sheet}
    isOpen={true}
    onOpenChange={onDialogOpenChange}
    onConfirm={confirmDeleteSheet}
    onCancel={() => {}}
  />
{/if}

{#if dialog.kind === "moveSheet"}
  <MoveSheetDialog
    sheet={dialog.sheet}
    {collections}
    isOpen={true}
    onOpenChange={onDialogOpenChange}
    onConfirm={confirmMoveSheet}
    onCancel={() => {}}
  />
{/if}
