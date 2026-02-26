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
  type DialogStateFields = { collection?: Collection; sheet?: Sheet };
  type DialogState =
    | ({ kind: null } & DialogStateFields)
    | ({ kind: "createCollection" } & DialogStateFields)
    | ({ kind: "renameCollection"; collection: Collection } & DialogStateFields)
    | ({ kind: "deleteCollection"; collection: Collection } & DialogStateFields)
    | ({
        kind: "changeCollectionColor";
        collection: Collection;
      } & DialogStateFields)
    | ({ kind: "renameSheet"; sheet: Sheet } & DialogStateFields)
    | ({ kind: "deleteSheet"; sheet: Sheet } & DialogStateFields)
    | ({ kind: "moveSheet"; sheet: Sheet } & DialogStateFields);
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
      onCreate={() => (dialog = { kind: "createCollection" })}
      onRenameRequest={(collection) =>
        (dialog = { kind: "renameCollection", collection })}
      onDeleteRequest={(collection) =>
        (dialog = { kind: "deleteCollection", collection })}
      onChangeColorRequest={(collection) =>
        (dialog = { kind: "changeCollectionColor", collection })}
    />

    <SheetsSection
      {collectionPath}
      {sheets}
      {uploading}
      onUpload={handleSheetUpload}
      onRenameRequest={(sheet) => (dialog = { kind: "renameSheet", sheet })}
      onDeleteRequest={(sheet) => (dialog = { kind: "deleteSheet", sheet })}
      onMoveRequest={(sheet) => (dialog = { kind: "moveSheet", sheet })}
    />
  </div></DropZone
>

<CreateCollectionDialog
  isOpen={dialog.kind === "createCollection"}
  onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
  onConfirm={handleCreateCollection}
  onCancel={() => (dialog = { kind: null })}
/>

{#if dialog.kind === "renameCollection"}
  <RenameCollectionDialog
    collection={dialog.collection}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={(newName) => handleRenameCollection(dialog.collection!, newName)}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "deleteCollection"}
  <DeleteCollectionDialog
    collection={dialog.collection}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={() => handleDeleteCollection(dialog.collection!)}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "changeCollectionColor"}
  <ChangeCollectionColorDialog
    collection={dialog.collection}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={(newColorHue) =>
      handleChangeCollectionColor(dialog.collection!, newColorHue)}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "renameSheet"}
  <RenameSheetDialog
    sheet={dialog.sheet}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={(newName) => handleRenameSheet(dialog.sheet!, newName)}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "deleteSheet"}
  <DeleteSheetDialog
    sheet={dialog.sheet}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={() => handleDeleteSheet(dialog.sheet!)}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "moveSheet"}
  <MoveSheetDialog
    sheet={dialog.sheet}
    {collections}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={(newId) => handleMoveSheet(dialog.sheet!, newId)}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}
