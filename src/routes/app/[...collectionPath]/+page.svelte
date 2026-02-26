<script lang="ts">
  import { page } from "$app/state";
  import { ChevronLeft } from "@lucide/svelte";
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
  import { useDialogState } from "../runes/use-dialog-state.svelte";
  import UserMenu from "$lib/features/account/components/user-menu.svelte";

  const collectionPath = $derived(page.params.collectionPath ?? "");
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

  const viewer = $derived(await getAppViewer());
  const user = $derived(viewer);
</script>

<DropZone onUpload={handleSheetUpload} class="relative min-h-screen">
  <!-- Color Bar -->
  <div class="h-1 w-screen mb-8" style="background-color: {colors.line}"></div>

  <div class="mx-auto px-4 max-w-7xl space-y-8">
    <!-- Navigation -->
    <div class="flex items-center justify-between gap-4">
      <div class="min-w-0">
        <div class="flex items-center gap-3">
          <a
            href="/app/{collectionPath.split('/').slice(0, -1).join('/')}"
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
      </div>
      <UserMenu {user} />
    </div>

    <CollectionsSection
      collections={directCollections}
      onCreate={createCollectionDialog.open}
      onRenameRequest={(collection) =>
        openCollectionDialog("rename", collection)}
      onDeleteRequest={(collection) =>
        openCollectionDialog("delete", collection)}
      onChangeColorRequest={(collection) =>
        openCollectionDialog("color", collection)}
    />

    <SheetsSection
      {collectionPath}
      {sheets}
      {uploading}
      onUpload={handleSheetUpload}
      onRenameRequest={(sheet) => openSheetDialog("rename", sheet)}
      onDeleteRequest={(sheet) => openSheetDialog("delete", sheet)}
      onMoveRequest={(sheet) => openSheetDialog("move", sheet)}
    />
  </div></DropZone
>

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
    onConfirm={(newName) => {
      if (!activeCollection) return;
      handleRenameCollection(activeCollection, newName);
    }}
    onCancel={() => {}}
  />
  <DeleteCollectionDialog
    collection={activeCollection}
    isOpen={activeCollectionDialog === "delete"}
    onOpenChange={onCollectionDialogOpenChange}
    onConfirm={() => {
      if (!activeCollection) return;
      handleDeleteCollection(activeCollection);
    }}
    onCancel={() => {}}
  />
  <ChangeCollectionColorDialog
    collection={activeCollection}
    isOpen={activeCollectionDialog === "color"}
    onOpenChange={onCollectionDialogOpenChange}
    onConfirm={(newColorHue) => {
      if (!activeCollection) return;
      handleChangeCollectionColor(activeCollection, newColorHue);
    }}
    onCancel={() => {}}
  />
{/if}

{#if activeSheet !== null}
  <RenameSheetDialog
    sheet={activeSheet}
    isOpen={activeSheetDialog === "rename"}
    onOpenChange={onSheetDialogOpenChange}
    onConfirm={(newName) => {
      if (!activeSheet) return;
      handleRenameSheet(activeSheet, newName);
    }}
    onCancel={() => {}}
  />
  <DeleteSheetDialog
    sheet={activeSheet}
    isOpen={activeSheetDialog === "delete"}
    onOpenChange={onSheetDialogOpenChange}
    onConfirm={() => {
      if (!activeSheet) return;
      handleDeleteSheet(activeSheet);
    }}
    onCancel={() => {}}
  />
  <MoveSheetDialog
    sheet={activeSheet}
    {collections}
    isOpen={activeSheetDialog === "move"}
    onOpenChange={onSheetDialogOpenChange}
    onConfirm={(newCollectionId) => {
      if (!activeSheet) return;
      handleMoveSheet(activeSheet, newCollectionId);
    }}
    onCancel={() => {}}
  />
{/if}
