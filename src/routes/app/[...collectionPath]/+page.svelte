<script lang="ts">
  import { onDestroy } from "svelte";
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

  const userId = $derived.by(() => data.user?.id ?? $rememberedUserId);
  const collectionPath = $derived(page.params.collectionPath ?? "");
  const uploadsDisabled = $derived($syncState.status === "offline");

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

    const result = await attemptLookup();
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

    if (
      !isResolvingMissingWorkspace &&
      userId &&
      $syncState.status !== "offline"
    ) {
      isResolvingMissingWorkspace = true;
      try {
        await syncNow(userId);
        if (isStaleLookup()) {
          return;
        }

        const retried = await attemptLookup();
        if (isStaleLookup()) {
          return;
        }

        if (retried) {
          workspace = retried as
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
      } finally {
        isResolvingMissingWorkspace = false;
      }
    }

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
    const _tick = $localChangeTick;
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
          $syncState.status !== "offline",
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
    if (!userId) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error creating collection",
      action: async () => {
        await createCollectionLocal({
          userId,
          name,
          parentPath: collectionPath,
          colorHue: Math.floor(Math.random() * 360),
          createdAt: Date.now(),
        });
        await syncNow(userId);
      },
    });
  }

  async function handleRenameCollection(collection: Collection, newName: string) {
    if (!userId) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error renaming collection",
      action: async () => {
        await updateCollectionLocal({
          userId,
          id: collection.id,
          newName,
        });
        await syncNow(userId);
      },
    });
  }

  async function handleDeleteCollection(collection: Collection) {
    if (!userId) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error deleting collection",
      action: async () => {
        await deleteCollectionLocal({
          userId,
          id: collection.id,
        });
        await syncNow(userId);
      },
    });
  }

  async function handleChangeCollectionColor(collection: Collection, newColorHue: number) {
    if (!userId) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error changing collection color",
      action: async () => {
        await updateCollectionLocal({
          userId,
          id: collection.id,
          newColorHue,
        });
        await syncNow(userId);
      },
    });
  }

  async function handleRenameSheet(sheet: Sheet, newName: string) {
    if (!userId) {
      return;
    }

    await runRemoteAction({
      errorMessage: "Error renaming sheet",
      action: async () => {
        await updateSheetLocal({
          userId,
          id: sheet.id,
          newName,
        });
        await syncNow(userId);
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
        await Promise.all(
          deletableSheets.map((sheet) => deleteSheetLocal({ userId, id: sheet.id })),
        );
        await syncNow(userId);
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
        await Promise.all(
          sheetsToMove.map((sheet) =>
            updateSheetLocal({
              userId,
              id: sheet.id,
              newCollectionId,
            }),
          ),
        );
        await syncNow(userId);
      },
    });
  }
</script>

{#if !userId}
  <div class="mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground space-y-3">
    <p>No local workspace is available on this device yet.</p>
    <p>
      <a href="/auth" class="underline">Sign in</a>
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
