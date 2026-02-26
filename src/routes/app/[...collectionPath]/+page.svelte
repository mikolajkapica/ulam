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
  import ClientOnly from "$lib/components/client-only.svelte";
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
  let uploading = $state(false);

  usePollingRefresh({
    shouldPoll: () =>
      collectionId !== null && sheets.some((sheet) => sheet.state === "processing"),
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

  async function handleRenameCollection(collection: Collection, newName: string) {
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

<DropZone
  onUpload={handleSheetUpload}
  class="relative min-h-screen"
>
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
      onRename={handleRenameCollection}
      onDelete={handleDeleteCollection}
      onChangeColor={handleChangeCollectionColor}
    />

    <SheetsSection
      {collectionPath}
      {sheets}
      {collections}
      {uploading}
      onUpload={handleSheetUpload}
      onRename={handleRenameSheet}
      onDelete={handleDeleteSheet}
      onMove={handleMoveSheet}
    />
  </div></DropZone
>

<ClientOnly>
  <CreateCollectionDialog
    isOpen={createCollectionDialog.state.isOpen}
    onOpenChange={createCollectionDialog.onOpenChange}
    onConfirm={handleCreateCollection}
    onCancel={() => {}}
  />
</ClientOnly>
