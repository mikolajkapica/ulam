<script lang="ts">
  import { onDestroy } from "svelte";
  import { resolve } from "$app/paths";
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
  import { handleUpload } from "$lib/features/sheets/client/handle-upload";
  import { page } from "$app/state";
  import { SHEET_STATE } from "$lib/domain";
  import { hslToHex, runRemoteAction } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import {
    createCollectionLocal,
    deleteCollectionLocal,
    deleteSheetLocal,
    getCollectionsForUserLocal,
    getCollectionWorkspaceLocal,
    localChangeTick,
    rememberedUserId,
    syncNow,
    syncState,
    updateCollectionLocal,
    updateSheetLocal,
  } from "$lib/features/sync/client";
  import { loadWithSyncFallback } from "$lib/features/sync/client/load-with-sync-fallback";
  import { mutateLocalThenSync } from "$lib/features/sync/client/mutate-local-then-sync";
  import { getCollectionPathParam } from "$lib/features/sync/client/route-params";
  import { toast } from "svelte-sonner";

  type DialogState =
    | { kind: null }
    | { kind: "createCollection" }
    | { kind: "renameCollection"; collection: Collection }
    | { kind: "deleteCollection"; collection: Collection }
    | { kind: "changeCollectionColor"; collection: Collection }
    | { kind: "renameSheet"; sheet: Sheet }
    | { kind: "deleteSheets"; sheets: Sheet[] }
    | { kind: "moveSheets"; sheets: Sheet[] };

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

  const { data } = $props<{
    data: {
      user: { id: string; email?: string; name?: string | null } | null;
    };
  }>();

  const userId = $derived.by(() => data.user?.id ?? rememberedUserId.value);
  const collectionPath = $derived(getCollectionPathParam(page.params));
  const uploadsDisabled = $derived(syncState.status === "offline");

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
    const _tick = localChangeTick.value;
    if (!userId) {
      workspace = null;
      allCollections = [];
      showWorkspaceUnavailable = false;
      clearWorkspaceUnavailableTimer();
      hasLoadedWorkspace = true;
      return;
    }

    void refreshLocalData();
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
        await mutateLocalThenSync({
          userId,
          mutate: async (activeUserId) => {
            await createCollectionLocal({
              userId: activeUserId,
              name,
              parentPath: collectionPath,
              colorHue: Math.floor(Math.random() * 360),
              createdAt: Date.now(),
            });
          },
          sync: syncNow,
        });
      },
    });
  }

  async function handleRenameCollection(collection: Collection, newName: string) {
    await runRemoteAction({
      errorMessage: "Error renaming collection",
      action: async () => {
        await mutateLocalThenSync({
          userId,
          mutate: async (activeUserId) => {
            await updateCollectionLocal({
              userId: activeUserId,
              id: collection.id,
              newName,
            });
          },
          sync: syncNow,
        });
      },
    });
  }

  async function handleDeleteCollection(collection: Collection) {
    await runRemoteAction({
      errorMessage: "Error deleting collection",
      action: async () => {
        await mutateLocalThenSync({
          userId,
          mutate: async (activeUserId) => {
            await deleteCollectionLocal({
              userId: activeUserId,
              id: collection.id,
            });
          },
          sync: syncNow,
        });
      },
    });
  }

  async function handleChangeCollectionColor(collection: Collection, newColorHue: number) {
    await runRemoteAction({
      errorMessage: "Error changing collection color",
      action: async () => {
        await mutateLocalThenSync({
          userId,
          mutate: async (activeUserId) => {
            await updateCollectionLocal({
              userId: activeUserId,
              id: collection.id,
              newColorHue,
            });
          },
          sync: syncNow,
        });
      },
    });
  }

  async function handleRenameSheet(sheet: Sheet, newName: string) {
    await runRemoteAction({
      errorMessage: "Error renaming sheet",
      action: async () => {
        await mutateLocalThenSync({
          userId,
          mutate: async (activeUserId) => {
            await updateSheetLocal({
              userId: activeUserId,
              id: sheet.id,
              newName,
            });
          },
          sync: syncNow,
        });
      },
    });
  }

  async function handleDeleteSheets(sheets: Sheet[]) {
    if (!userId) {
      return;
    }

    const deletableSheets = sheets.filter((sheet) => Boolean(sheet.collectionId));
    if (deletableSheets.length === 0) {
      return;
    }

    await runRemoteAction({
      errorMessage:
        deletableSheets.length === 1
          ? "Error deleting sheet"
          : "Error deleting sheets",
      action: async () => {
        await mutateLocalThenSync({
          userId,
          mutate: async (activeUserId) => {
            await Promise.all(
              deletableSheets.map((sheet) =>
                deleteSheetLocal({ userId: activeUserId, id: sheet.id }),
              ),
            );
          },
          sync: syncNow,
        });
      },
    });
  }

  async function handleMoveSheets(sheets: Sheet[], newCollectionId: string) {
    if (!userId || sheets.length === 0) {
      return;
    }

    const sheetsToMove = sheets.filter(
      (sheet) => sheet.collectionId !== newCollectionId,
    );
    if (sheetsToMove.length === 0) {
      return;
    }

    await runRemoteAction({
      errorMessage:
        sheetsToMove.length === 1 ? "Error moving sheet" : "Error moving sheets",
      action: async () => {
        await mutateLocalThenSync({
          userId,
          mutate: async (activeUserId) => {
            await Promise.all(
              sheetsToMove.map((sheet) =>
                updateSheetLocal({
                  userId: activeUserId,
                  id: sheet.id,
                  newCollectionId,
                }),
              ),
            );
          },
          sync: syncNow,
        });
      },
    });
  }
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

    <div class="mx-auto px-4 max-w-7xl space-y-8">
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
        sheets={workspace.sheets}
        {uploading}
        uploadsDisabled={uploadsDisabled}
        onUpload={handleSheetUpload}
        onRenameRequest={(sheet) => (dialog = { kind: "renameSheet", sheet })}
        onDeleteRequest={(sheet) => (dialog = { kind: "deleteSheets", sheets: [sheet] })}
        onMoveRequest={(sheet) => (dialog = { kind: "moveSheets", sheets: [sheet] })}
        onBulkDeleteRequest={(sheets) => (dialog = { kind: "deleteSheets", sheets })}
        onBulkMoveRequest={(sheets) => (dialog = { kind: "moveSheets", sheets })}
      />
    </div>
  </DropZone>
{/if}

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

{#if dialog.kind === "deleteSheets"}
  <DeleteSheetDialog
    sheets={dialog.sheets}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={() => {
      if (dialog.kind === "deleteSheets") {
        handleDeleteSheets(dialog.sheets);
      }
    }}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}

{#if dialog.kind === "moveSheets"}
  <MoveSheetDialog
    sheets={dialog.sheets}
    collections={allCollections}
    isOpen={true}
    onOpenChange={(isOpen) => !isOpen && (dialog = { kind: null })}
    onConfirm={(newId) => {
      if (dialog.kind === "moveSheets") {
        handleMoveSheets(dialog.sheets, newId);
      }
    }}
    onCancel={() => (dialog = { kind: null })}
  />
{/if}
