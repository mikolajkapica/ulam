<script lang="ts">
  import { onDestroy, type Component } from "svelte";
  import { resolve } from "$app/paths";
  import ChangeCollectionColorDialog from "./components/change-collection-color-dialog.svelte";
  import CollectionsSection from "./components/collections-section.svelte";
  import CreateCollectionDialog from "./components/create-collection-dialog.svelte";
  import DeleteItemsDialog from "./components/delete-items-dialog.svelte";
  import DropZone from "$lib/components/drop-zone.svelte";
  import MoveItemsDialog, {
    type MoveDestinationOption,
  } from "./components/move-items-dialog.svelte";
  import RenameCollectionDialog from "./components/rename-collection-dialog.svelte";
  import RenameSheetDialog from "./components/rename-sheet-dialog.svelte";
  import SheetsSection from "./components/sheets-section.svelte";
  import WorkspaceHeader from "./components/workspace-header.svelte";
  import { Button } from "$lib/components/ui/button";
  import type { Collection, Sheet } from "$lib/server/db/schema";
  import { handleUpload } from "$lib/features/sheets/client/handle-upload";
  import { page } from "$app/state";
  import { SHEET_STATE } from "$lib/domain";
  import { hslToHex } from "$lib/utils/colors";
  import { runRemoteAction } from "$lib/utils/remote-action";
  import {
    createCollectionLocal,
    deleteCollectionLocal,
    deleteSheetLocal,
    getCollectionsForUserLocal,
    getCollectionWorkspaceLocal,
    rememberedUserId,
    subscribeCollectionsForUserLocal,
    subscribeCollectionWorkspaceLocal,
    syncNow,
    syncState,
    usePollingRefresh,
    updateCollectionLocal,
    updateSheetLocal,
  } from "$lib/features/sync/client";
  import { loadWithSyncFallback } from "$lib/features/sync/client/load-with-sync-fallback";
  import { getCollectionPathParam } from "$lib/features/sync/client/route-params";
  import {
    buildMixedDeletePlan,
    buildMixedMovePlan,
    uniqueById,
  } from "./components/move-planner";
  import {
    createEmptySelectionState,
    enterCollectionSelection as enterCollectionSelectionState,
    enterSheetSelection as enterSheetSelectionState,
    getSelectionKind,
    pruneSelectionState,
    toggleCollectionSelection as toggleCollectionSelectionState,
    toggleSheetSelection as toggleSheetSelectionState,
    type SelectionKind,
    type SelectionState,
  } from "./components/selection-state";
  import { toast } from "svelte-sonner";

  type DialogState =
    | { kind: null }
    | { kind: "createCollection" }
    | { kind: "renameCollection"; collection: Collection }
    | { kind: "deleteItems"; collections: Collection[]; sheets: Sheet[] }
    | { kind: "moveItems"; collections: Collection[]; sheets: Sheet[] }
    | { kind: "changeCollectionColor"; collection: Collection }
    | { kind: "renameSheet"; sheet: Sheet };

  type DialogComponent =
    | typeof ChangeCollectionColorDialog
    | typeof CreateCollectionDialog
    | typeof DeleteItemsDialog
    | typeof MoveItemsDialog
    | typeof RenameCollectionDialog
    | typeof RenameSheetDialog;

  type DialogConfig = {
    component: DialogComponent;
    props: Record<string, unknown>;
  };

  let dialog = $state<DialogState>({ kind: null });
  let uploading = $state(false);
  let workspace = $state<{
    collection: Collection;
    directCollections: Collection[];
    sheets: Sheet[];
  } | null>(null);
  let allCollections = $state<Collection[]>([]);
  let hasLoadedWorkspace = $state(false);
  let isResolvingMissingWorkspace = $state(false);
  let showWorkspaceUnavailable = $state(false);
  let workspaceUnavailableTimer: ReturnType<typeof setTimeout> | null = null;
  let lastWorkspaceKey = $state<string | null>(null);
  let selectionState = $state<SelectionState>(createEmptySelectionState());

  const { data } = $props<{
    data: {
      user: { id: string; email?: string; name?: string | null } | null;
    };
  }>();

  const userId = $derived.by(() => data.user?.id ?? rememberedUserId.value);
  const collectionPath = $derived(getCollectionPathParam(page.params));
  const uploadsDisabled = $derived(syncState.status === "offline");
  const selectedCollections = $derived.by<Collection[]>(() => {
    if (!workspace) {
      return [];
    }

    return workspace.directCollections.filter((collection) =>
      selectionState.selectedCollectionIds.includes(collection.id),
    );
  });
  const selectedSheets = $derived.by<Sheet[]>(() => {
    if (!workspace) {
      return [];
    }

    return workspace.sheets.filter((sheet) =>
      selectionState.selectedSheetIds.includes(sheet.id),
    );
  });
  const selectedCollectionCount = $derived(selectedCollections.length);
  const selectedSheetCount = $derived(selectedSheets.length);
  const selectedCount = $derived(selectedCollectionCount + selectedSheetCount);
  const selectionKind = $derived.by<SelectionKind>(() =>
    getSelectionKind({
      selectedCollectionCount,
      selectedSheetCount,
    }),
  );

  function closeDialog() {
    dialog = { kind: null };
  }

  function clearSelectionMode() {
    selectionState = createEmptySelectionState();
  }

  function enterCollectionSelection(collectionId: string) {
    selectionState = enterCollectionSelectionState(selectionState, collectionId);
  }

  function enterSheetSelection(sheetId: string) {
    selectionState = enterSheetSelectionState(selectionState, sheetId);
  }

  function toggleCollectionSelection(collectionId: string) {
    selectionState = toggleCollectionSelectionState(selectionState, collectionId);
  }

  function toggleSheetSelection(sheetId: string) {
    selectionState = toggleSheetSelectionState(selectionState, sheetId);
  }

  const dialogController = {
    close: closeDialog,
    openCreateCollection: () => {
      dialog = { kind: "createCollection" };
    },
    openRenameCollection: (collection: Collection) => {
      dialog = { kind: "renameCollection", collection };
    },
    openDeleteCollection: (collection: Collection) => {
      dialog = { kind: "deleteItems", collections: [collection], sheets: [] };
    },
    openDeleteItems: (collections: Collection[], sheets: Sheet[]) => {
      dialog = { kind: "deleteItems", collections, sheets };
    },
    openMoveCollections: (collections: Collection[]) => {
      dialog = { kind: "moveItems", collections, sheets: [] };
    },
    openMoveItems: (collections: Collection[], sheets: Sheet[]) => {
      dialog = { kind: "moveItems", collections, sheets };
    },
    openChangeCollectionColor: (collection: Collection) => {
      dialog = { kind: "changeCollectionColor", collection };
    },
    openRenameSheet: (sheet: Sheet) => {
      dialog = { kind: "renameSheet", sheet };
    },
    openDeleteSheets: (sheets: Sheet[]) => {
      dialog = { kind: "deleteItems", collections: [], sheets };
    },
    openMoveSheets: (sheets: Sheet[]) => {
      dialog = { kind: "moveItems", collections: [], sheets };
    },
  };

  function clearWorkspaceUnavailableTimer() {
    if (workspaceUnavailableTimer) {
      clearTimeout(workspaceUnavailableTimer);
      workspaceUnavailableTimer = null;
    }
  }

  function scheduleWorkspaceUnavailable() {
    if (showWorkspaceUnavailable || workspaceUnavailableTimer) {
      return;
    }

    workspaceUnavailableTimer = setTimeout(() => {
      showWorkspaceUnavailable = true;
      workspaceUnavailableTimer = null;
    }, 1400);
  }

  async function refreshWorkspace() {
    const currentWorkspaceKey = userId ? `${userId}:${collectionPath}` : null;
    if (lastWorkspaceKey !== currentWorkspaceKey) {
      lastWorkspaceKey = currentWorkspaceKey;
      hasLoadedWorkspace = false;
      showWorkspaceUnavailable = false;
      clearWorkspaceUnavailableTimer();
    }

    if (!userId) {
      workspace = null;
      showWorkspaceUnavailable = false;
      clearWorkspaceUnavailableTimer();
      return;
    }

    const attemptLookup = () =>
      getCollectionWorkspaceLocal({
        userId,
        collectionPath,
      });
    const lookupKeyAtStart = currentWorkspaceKey;
    const isStaleLookup = () => lastWorkspaceKey !== lookupKeyAtStart;

    const result = await loadWithSyncFallback({
      lookup: attemptLookup,
      sync: async () => {
        if (!userId) {
          return;
        }

        isResolvingMissingWorkspace = true;
        try {
          await syncNow(userId);
        } finally {
          isResolvingMissingWorkspace = false;
        }
      },
      canSync:
        Boolean(userId) &&
        !isResolvingMissingWorkspace &&
        syncState.status !== "offline",
      isStale: isStaleLookup,
    });

    if (isStaleLookup()) {
      return;
    }

    if (result) {
      workspace = result as
        | {
            collection: Collection;
            directCollections: Collection[];
            sheets: Sheet[];
          }
        | null;
      showWorkspaceUnavailable = false;
      clearWorkspaceUnavailableTimer();
      return;
    }

    workspace = null;
    scheduleWorkspaceUnavailable();
  }

  onDestroy(() => {
    clearWorkspaceUnavailableTimer();
  });

  async function refreshAllCollections() {
    if (!userId) {
      allCollections = [];
      return;
    }

    const rows = await getCollectionsForUserLocal(userId);
    allCollections = [...rows].sort((a, b) => b.createdAt - a.createdAt) as Collection[];
  }

  async function refreshLocalData() {
    await Promise.all([refreshWorkspace(), refreshAllCollections()]);
    hasLoadedWorkspace = true;
  }

  $effect(() => {
    if (!userId) {
      workspace = null;
      allCollections = [];
      showWorkspaceUnavailable = false;
      clearWorkspaceUnavailableTimer();
      hasLoadedWorkspace = true;
      return;
    }

    void refreshLocalData();

    const stopWorkspaceSubscription = subscribeCollectionWorkspaceLocal({
      userId,
      collectionPath,
      onData: () => {
        void refreshWorkspace();
      },
      onError: (error) => {
        console.error("Workspace subscription failed", error);
      },
    });

    const stopCollectionsSubscription = subscribeCollectionsForUserLocal({
      userId,
      onData: () => {
        void refreshAllCollections();
      },
      onError: (error) => {
        console.error("Collections subscription failed", error);
      },
    });

    return () => {
      stopWorkspaceSubscription();
      stopCollectionsSubscription();
    };
  });

  $effect(() => {
    if (!workspace) {
      if (
        selectionState.selectionMode ||
        selectionState.selectedCollectionIds.length > 0 ||
        selectionState.selectedSheetIds.length > 0
      ) {
        clearSelectionMode();
      }
      return;
    }

    const nextSelectionState = pruneSelectionState(
      selectionState,
      workspace.directCollections.map((collection) => collection.id),
      workspace.sheets.map((sheet) => sheet.id),
    );

    if (
      nextSelectionState.selectionMode !== selectionState.selectionMode ||
      nextSelectionState.selectedCollectionIds.length !==
        selectionState.selectedCollectionIds.length ||
      nextSelectionState.selectedSheetIds.length !==
        selectionState.selectedSheetIds.length
    ) {
      selectionState = nextSelectionState;
    }
  });

  usePollingRefresh({
    shouldPoll: () =>
      Boolean(
        userId &&
          workspace?.sheets.some((sheet) => sheet.state === SHEET_STATE.PROCESSING) &&
          syncState.status !== "offline",
      ),
    refresh: async () => {
      if (userId) {
        await syncNow(userId);
      }
    },
    interval: 3000,
  });

  async function handleSheetUpload(files: File[]) {
    if (!userId || files.length === 0) {
      return;
    }

    if (uploadsDisabled) {
      toast.error("Uploads require internet connection.");
      return;
    }

    if (!workspace) {
      return;
    }

    uploading = true;
    try {
      await handleUpload({ files, collectionId: workspace.collection.id });
      await syncNow(userId);
    } finally {
      uploading = false;
    }
  }

  async function handleCreateCollection(name: string) {
    await runRemoteAction({
      errorMessage: "Error creating collection",
      action: async () => {
        if (!userId) {
          return;
        }

        await createCollectionLocal({
          userId,
          name,
          parentPath: collectionPath,
          colorHue: Math.floor(Math.random() * 360),
          createdAt: Date.now(),
        });
      },
    });
  }

  async function handleRenameCollection(collection: Collection, newName: string) {
    await runRemoteAction({
      errorMessage: "Error renaming collection",
      action: async () => {
        if (!userId) {
          return;
        }

        await updateCollectionLocal({
          userId,
          id: collection.id,
          newName,
        });
      },
    });
  }

  async function handleDeleteItems(collections: Collection[], sheets: Sheet[]) {
    if (!userId || (collections.length === 0 && sheets.length === 0)) {
      return;
    }

    const deletePlan = buildMixedDeletePlan({
      allCollections,
      selectedCollections: collections,
      selectedSheets: sheets,
    });
    const collectionsToDelete = deletePlan.collectionsToDelete;
    const sheetsToDelete = deletePlan.sheetsToDelete;

    if (collectionsToDelete.length === 0 && sheetsToDelete.length === 0) {
      return;
    }

    const errorMessage =
      collectionsToDelete.length > 0 && sheetsToDelete.length > 0
        ? "Error deleting selected items"
        : collectionsToDelete.length > 0
          ? collectionsToDelete.length === 1
            ? "Error deleting collection"
            : "Error deleting collections"
          : sheetsToDelete.length === 1
            ? "Error deleting sheet"
            : "Error deleting sheets";

    await runRemoteAction({
      errorMessage,
      action: async () => {
        await Promise.all(
          collectionsToDelete.map((collection) =>
            deleteCollectionLocal({
              userId,
              id: collection.id,
            }),
          ),
        );

        await Promise.all(
          sheetsToDelete.map((sheet) =>
            deleteSheetLocal({
              userId,
              id: sheet.id,
            }),
          ),
        );
      },
    });
  }

  async function handleMoveItems(
    collections: Collection[],
    sheets: Sheet[],
    newCollectionId: string,
  ) {
    if (!userId || (collections.length === 0 && sheets.length === 0)) {
      return;
    }

    const movePlan = buildMixedMovePlan({
      allCollections,
      selectedCollections: collections,
      selectedSheets: sheets,
      targetCollectionId: newCollectionId,
    });

    if (!movePlan.targetParentPath) {
      return;
    }

    if (movePlan.collectionsToMove.length === 0 && movePlan.sheetsToMove.length === 0) {
      return;
    }

    const hasCollectionMoves = movePlan.collectionsToMove.length > 0;
    const hasSheetMoves = movePlan.sheetsToMove.length > 0;
    const errorMessage =
      hasCollectionMoves && hasSheetMoves
        ? "Error moving selected items"
        : hasCollectionMoves
          ? movePlan.collectionsToMove.length === 1
            ? "Error moving collection"
            : "Error moving collections"
          : movePlan.sheetsToMove.length === 1
            ? "Error moving sheet"
            : "Error moving sheets";

    await runRemoteAction({
      errorMessage,
      action: async () => {
        await Promise.all([
          ...movePlan.collectionsToMove.map((collection) =>
            updateCollectionLocal({
              userId,
              id: collection.id,
              newParentPath: movePlan.targetParentPath ?? "",
            }),
          ),
          ...movePlan.sheetsToMove.map((sheet) =>
            updateSheetLocal({
              userId,
              id: sheet.id,
              newCollectionId,
            }),
          ),
        ]);
      },
    });
  }

  async function handleChangeCollectionColor(collection: Collection, newColorHue: number) {
    await runRemoteAction({
      errorMessage: "Error changing collection color",
      action: async () => {
        if (!userId) {
          return;
        }

        await updateCollectionLocal({
          userId,
          id: collection.id,
          newColorHue,
        });
      },
    });
  }

  async function handleRenameSheet(sheet: Sheet, newName: string) {
    await runRemoteAction({
      errorMessage: "Error renaming sheet",
      action: async () => {
        if (!userId) {
          return;
        }

        await updateSheetLocal({
          userId,
          id: sheet.id,
          newName,
        });
      },
    });
  }

  function handleSelectionMoveRequest() {
    if (selectedCollections.length === 0 && selectedSheets.length === 0) {
      return;
    }

    dialogController.openMoveItems([...selectedCollections], [...selectedSheets]);
  }

  function handleSelectionDeleteRequest() {
    if (selectedCollections.length === 0 && selectedSheets.length === 0) {
      return;
    }

    dialogController.openDeleteItems([...selectedCollections], [...selectedSheets]);
  }

  function getMoveDialogDescription(collections: Collection[], sheets: Sheet[]) {
    const uniqueCollections = uniqueById(collections);
    const uniqueSheets = uniqueById(sheets);

    if (uniqueCollections.length > 0 && uniqueSheets.length > 0) {
      return `Choose a destination for ${uniqueCollections.length} collections and ${uniqueSheets.length} sheets.`;
    }

    if (uniqueCollections.length > 0) {
      if (uniqueCollections.length === 1) {
        return `Choose a destination to move "${uniqueCollections[0]?.name ?? "collection"}" into.`;
      }

      return `Choose a destination to move ${uniqueCollections.length} collections into.`;
    }

    if (uniqueSheets.length === 1) {
      return `Choose a destination to move "${uniqueSheets[0]?.name ?? "sheet"}" into.`;
    }

    return `Choose a destination to move ${uniqueSheets.length} sheets into.`;
  }

  function getDeleteDialogConfig(collections: Collection[], sheets: Sheet[]) {
    const uniqueCollections = uniqueById(collections);
    const uniqueSheets = uniqueById(sheets).filter((sheet) =>
      Boolean(sheet.collectionId),
    );

    if (uniqueCollections.length > 0 && uniqueSheets.length > 0) {
      return {
        title: "Delete Selected Items",
        description: `Are you sure you want to delete ${uniqueCollections.length} collections and ${uniqueSheets.length} sheets? Deleting collections will also remove sheets inside them. This action cannot be undone.`,
      };
    }

    if (uniqueCollections.length > 0) {
      if (uniqueCollections.length === 1) {
        const collectionName = uniqueCollections[0]?.name ?? "this collection";
        return {
          title: "Delete Collection",
          description: `Are you sure you want to delete "${collectionName}"? This will also delete all sheets inside. This action cannot be undone.`,
        };
      }

      return {
        title: "Delete Collections",
        description: `Are you sure you want to delete ${uniqueCollections.length} collections? This will also delete all sheets inside. This action cannot be undone.`,
      };
    }

    if (uniqueSheets.length === 1) {
      const sheetName = uniqueSheets[0]?.name ?? "this sheet";
      return {
        title: "Delete Sheet",
        description: `Are you sure you want to delete "${sheetName}"? This action cannot be undone.`,
      };
    }

    return {
      title: "Delete Sheets",
      description: `Are you sure you want to delete ${uniqueSheets.length} sheets? This action cannot be undone.`,
    };
  }

  function getMoveDestinations(collections: Collection[], sheets: Sheet[]) {
    const uniqueCollections = uniqueById(collections);
    const uniqueSheets = uniqueById(sheets);

    return allCollections.map<MoveDestinationOption>((destination) => {
      const movePlan = buildMixedMovePlan({
        allCollections,
        selectedCollections: uniqueCollections,
        selectedSheets: uniqueSheets,
        targetCollectionId: destination.id,
      });
      const isBlocked = movePlan.blockedDestinationIds.includes(destination.id);
      const isNoOp =
        movePlan.collectionsToMove.length === 0 && movePlan.sheetsToMove.length === 0;

      return {
        id: destination.id,
        label: destination.name,
        disabled: isBlocked || isNoOp,
      };
    });
  }

  const activeDialog = $derived.by<DialogConfig | null>(() => {
    const onOpenChange = (isOpen: boolean) => {
      if (!isOpen) {
        closeDialog();
      }
    };

    switch (dialog.kind) {
      case "createCollection":
        return {
          component: CreateCollectionDialog,
          props: {
            isOpen: true,
            onOpenChange,
            onConfirm: handleCreateCollection,
            onCancel: closeDialog,
          },
        };
      case "renameCollection": {
        const collection = dialog.collection;
        return {
          component: RenameCollectionDialog,
          props: {
            collection,
            isOpen: true,
            onOpenChange,
            onConfirm: (newName: string) => {
              void handleRenameCollection(collection, newName);
            },
            onCancel: closeDialog,
          },
        };
      }
      case "deleteItems": {
        const collections = dialog.collections;
        const sheets = dialog.sheets;
        const deleteDialogConfig = getDeleteDialogConfig(collections, sheets);
        return {
          component: DeleteItemsDialog,
          props: {
            title: deleteDialogConfig.title,
            description: deleteDialogConfig.description,
            isOpen: true,
            onOpenChange,
            onConfirm: () => {
              void handleDeleteItems(collections, sheets);
            },
            onCancel: closeDialog,
          },
        };
      }
      case "changeCollectionColor": {
        const collection = dialog.collection;
        return {
          component: ChangeCollectionColorDialog,
          props: {
            collection,
            isOpen: true,
            onOpenChange,
            onConfirm: (newColorHue: number) => {
              void handleChangeCollectionColor(collection, newColorHue);
            },
            onCancel: closeDialog,
          },
        };
      }
      case "renameSheet": {
        const sheet = dialog.sheet;
        return {
          component: RenameSheetDialog,
          props: {
            sheet,
            isOpen: true,
            onOpenChange,
            onConfirm: (newName: string) => {
              void handleRenameSheet(sheet, newName);
            },
            onCancel: closeDialog,
          },
        };
      }
      case "moveItems": {
        const collections = dialog.collections;
        const sheets = dialog.sheets;
        const destinations = getMoveDestinations(collections, sheets);
        return {
          component: MoveItemsDialog,
          props: {
            description: getMoveDialogDescription(collections, sheets),
            destinations,
            isOpen: true,
            onOpenChange,
            onConfirm: (destinationId: string) => {
              void handleMoveItems(collections, sheets, destinationId);
            },
            onCancel: closeDialog,
          },
        };
      }
      case null:
        return null;
      default:
        return null;
    }
  });
</script>

{#if !userId}
  <div class="mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground space-y-3">
    <p>No local workspace is available on this device yet.</p>
    <p>
      <a href={resolve("/auth")} class="underline">Sign in</a>
      to load your workspace and enable offline access.
    </p>
  </div>
{:else if !workspace && hasLoadedWorkspace && showWorkspaceUnavailable}
  <div class="mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground">
    Collection not available offline yet.
  </div>
{:else if workspace}
  <DropZone
    onUpload={handleSheetUpload}
    class="relative min-h-screen"
    disabled={uploadsDisabled}
  >
    {#if collectionPath !== ""}
      <div
        class="h-1 w-screen mb-8"
        style="background-color: {hslToHex(workspace.collection.colorHue, 70, 50)}"
      ></div>
    {/if}

    <div class="mx-auto px-4 max-w-7xl space-y-8 {selectionState.selectionMode ? 'pb-32 sm:pb-28' : ''}">
      <WorkspaceHeader
        {collectionPath}
        collectionName={workspace.collection.name}
        user={data.user}
      />

      {#if uploadsDisabled}
        <p class="text-xs text-muted-foreground">Uploads require internet connection.</p>
      {/if}

      <CollectionsSection
        collections={workspace.directCollections}
        onCreate={dialogController.openCreateCollection}
        onRenameRequest={dialogController.openRenameCollection}
        onDeleteRequest={dialogController.openDeleteCollection}
        onMoveRequest={(collection) => dialogController.openMoveCollections([collection])}
        onChangeColorRequest={dialogController.openChangeCollectionColor}
        selectionMode={selectionState.selectionMode}
        selectedCollectionIds={selectionState.selectedCollectionIds}
        onEnterSelection={enterCollectionSelection}
        onToggleSelection={toggleCollectionSelection}
        onClearSelection={clearSelectionMode}
      />

      <SheetsSection
        {collectionPath}
        sheets={workspace.sheets}
        {uploading}
        uploadsDisabled={uploadsDisabled}
        onUpload={handleSheetUpload}
        onRenameRequest={dialogController.openRenameSheet}
        onDeleteRequest={(sheet) => dialogController.openDeleteSheets([sheet])}
        onMoveRequest={(sheet) => dialogController.openMoveSheets([sheet])}
        selectionMode={selectionState.selectionMode}
        selectedSheetIds={selectionState.selectedSheetIds}
        onEnterSelection={enterSheetSelection}
        onToggleSelection={toggleSheetSelection}
        onClearSelection={clearSelectionMode}
      />
    </div>

    {#if selectionState.selectionMode}
      <div
        class="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-xl rounded-xl border bg-card/95 px-3 py-2 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-card/85"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="text-sm font-medium">
            {selectedCount} selected
            {#if selectionKind === "mixed"}
              ({selectedCollectionCount} collections, {selectedSheetCount} sheets)
            {/if}
          </p>
          <div class="flex items-center gap-2">
            <Button variant="outline" size="sm" onclick={clearSelectionMode}>Cancel</Button>
            {#if
              selectionKind === "sheets" ||
              selectionKind === "collections" ||
              selectionKind === "mixed"}
              <Button
                variant="outline"
                size="sm"
                onclick={handleSelectionMoveRequest}
                disabled={selectedCount === 0}
              >
                Move
              </Button>
            {/if}
            <Button
              variant="destructive"
              size="sm"
              onclick={handleSelectionDeleteRequest}
              disabled={selectedCount === 0}
            >
              {selectionKind === "mixed" ? "Delete all" : "Delete"}
            </Button>
          </div>
        </div>
      </div>
    {/if}
  </DropZone>
{/if}

{#if activeDialog}
  {@const ActiveDialogComponent = activeDialog.component as Component<Record<string, unknown>>}
  <ActiveDialogComponent {...activeDialog.props} />
{/if}
