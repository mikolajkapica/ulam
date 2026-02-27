<script lang="ts">
  import ChangeCollectionColorDialog from "./components/change-collection-color-dialog.svelte";
  import CollectionsSection from "./components/collections-section.svelte";
  import CreateCollectionDialog from "./components/create-collection-dialog.svelte";
  import DeleteCollectionDialog from "./components/delete-collection-dialog.svelte";
  import DeleteSheetDialog from "./components/delete-sheet-dialog.svelte";
  import DropZone from "$lib/components/drop-zone.svelte";
  import MoveSheetDialog from "./components/move-sheet-dialog.svelte";
  import RenameCollectionDialog from "./components/rename-collection-dialog.svelte";
  import RenameSheetDialog from "./components/rename-sheet-dialog.svelte";
  import SheetsSection from "./components/sheets-section.svelte";
  import WorkspaceHeader from "./components/workspace-header.svelte";
  import type { Collection, Sheet } from "$lib/server/db/schema";
  import { handleUpload } from "$lib/features/sheets/handle-upload";
  import { page } from "$app/state";
  import { SHEET_STATE } from "$lib/features/sheets/sheet-state";
  import { hslToHex, runRemoteAction } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import {
    createCollection,
    deleteCollection,
    getCollectionByPath,
    getCollections,
    getDirectDescendantsOfCollection,
    updateCollection,
  } from "$lib/features/collections/api.remote";
  import {
    deleteSheet,
    getSheetsByCollectionId,
    updateSheet,
  } from "$lib/features/sheets/api.remote";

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

  const collectionPath = $derived(page.params.collectionPath ?? "");

  let { data } = $props();

  const [collection, directCollections] = $derived(
    await Promise.all([
      getCollectionByPath({ collectionPath }),
      getDirectDescendantsOfCollection({ collectionPath }),
    ]),
  );

  const sheetsRequest = $derived(getSheetsByCollectionId(collection.id));
  const sheets = $derived(await sheetsRequest);

  usePollingRefresh({
    shouldPoll: () =>
      sheets.some((sheet) => sheet.state === SHEET_STATE.PROCESSING),
    refresh: () => sheetsRequest.refresh(),
  });

  async function handleSheetUpload(files: File[]) {
    if (files.length === 0) {
      return;
    }

    uploading = true;
    try {
      await handleUpload({ files, collectionId: collection.id });
    } finally {
      uploading = false;
    }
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

  async function handleRenameSheet(sheet: Sheet, newName: string) {
    await runRemoteAction({
      errorMessage: "Error renaming sheet",
      action: () =>
        updateSheet({
          id: sheet.id,
          newName,
        }).updates(getSheetsByCollectionId(collection.id)),
    });
  }

  async function handleDeleteSheet(sheet: Sheet) {
    if (!sheet.collectionId) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error deleting sheet",
      action: () =>
        deleteSheet({ id: sheet.id }).updates(
          getSheetsByCollectionId(collection.id),
        ),
    });
  }

  async function handleMoveSheet(sheet: Sheet, newCollectionId: string) {
    await runRemoteAction({
      errorMessage: "Error moving sheet",
      action: () =>
        updateSheet({
          id: sheet.id,
          newCollectionId,
        }).updates(getSheetsByCollectionId(collection.id)),
    });
  }
</script>

<DropZone onUpload={handleSheetUpload} class="relative min-h-screen">
  {#if collectionPath !== ""}
    <div
      class="h-1 w-screen mb-8"
      style="background-color: {hslToHex(collection.colorHue, 70, 50)}"
    ></div>
  {/if}

  <div class="mx-auto px-4 max-w-7xl space-y-8">
    <WorkspaceHeader
      {collectionPath}
      collectionName={collection.name}
      user={data.user}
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
    onConfirm={(newName) => {
      if (dialog.kind === "renameCollection") {
        handleRenameCollection(dialog.collection, newName);
      }
    }}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "deleteCollection"}
  <DeleteCollectionDialog
    collection={dialog.collection}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={() => {
      if (dialog.kind === "deleteCollection") {
        handleDeleteCollection(dialog.collection);
      }
    }}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "changeCollectionColor"}
  <ChangeCollectionColorDialog
    collection={dialog.collection}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={(newColorHue) => {
      if (dialog.kind === "changeCollectionColor") {
        handleChangeCollectionColor(dialog.collection!, newColorHue);
      }
    }}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "renameSheet"}
  <RenameSheetDialog
    sheet={dialog.sheet}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={(newName) => {
      if (dialog.kind === "renameSheet") {
        handleRenameSheet(dialog.sheet, newName);
      }
    }}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "deleteSheet"}
  <DeleteSheetDialog
    sheet={dialog.sheet}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={() => {
      if (dialog.kind === "deleteSheet") {
        handleDeleteSheet(dialog.sheet);
      }
    }}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "moveSheet"}
  {#await getCollections() then collections}
    <MoveSheetDialog
      sheet={dialog.sheet}
      {collections}
      isOpen={true}
      onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
      onConfirm={(newId) => {
        if (dialog.kind === "moveSheet") {
          handleMoveSheet(dialog.sheet, newId);
        }
      }}
      onCancel={() => (dialog = { kind: null })}
    />
  {/await}
{/if}
