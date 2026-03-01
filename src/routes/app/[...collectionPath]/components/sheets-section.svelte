<script lang="ts">
  import { onDestroy } from "svelte";
  import Card from "./sheet-card.svelte";
  import UploadCard from "./upload-card.svelte";
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import { Button } from "$lib/components/ui/button";
  import { FileText } from "@lucide/svelte";
  import type { Sheet } from "$lib/server/db/schema";

  const LONG_PRESS_MS = 420;
  const LONG_PRESS_MOVE_THRESHOLD_PX = 12;
  const CLICK_SUPPRESSION_WINDOW_MS = 300;

  let {
    collectionPath,
    sheets,
    uploading,
    uploadsDisabled = false,
    onUpload,
    onRenameRequest,
    onDeleteRequest,
    onMoveRequest,
    onBulkDeleteRequest,
    onBulkMoveRequest,
  } = $props<{
    collectionPath: string;
    sheets: Sheet[];
    uploading: boolean;
    uploadsDisabled?: boolean;
    onUpload: (files: File[]) => void | Promise<void>;
    onRenameRequest: (sheet: Sheet) => void;
    onDeleteRequest: (sheet: Sheet) => void;
    onMoveRequest: (sheet: Sheet) => void;
    onBulkDeleteRequest: (sheets: Sheet[]) => void;
    onBulkMoveRequest: (sheets: Sheet[]) => void;
  }>();

  let fileInput: HTMLInputElement | undefined;
  let selectionMode = $state(false);
  let selectedSheetIds = $state<string[]>([]);
  let suppressClickSheetId = $state<string | null>(null);
  let suppressClickResetTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingLongPress:
    | { sheetId: string; startX: number; startY: number }
    | null = null;
  let longPressTimer: ReturnType<typeof setTimeout> | null = null;

  const selectedSheets = $derived.by(() =>
    sheets.filter((sheet: Sheet) => selectedSheetIds.includes(sheet.id)),
  );

  const selectedCount = $derived(selectedSheets.length);

  $effect(() => {
    const visibleSheetIds = sheets.map((sheet: Sheet) => sheet.id);
    const nextSelectedIds = selectedSheetIds.filter((id) =>
      visibleSheetIds.includes(id),
    );
    if (nextSelectedIds.length !== selectedSheetIds.length) {
      selectedSheetIds = nextSelectedIds;
    }

    if (selectionMode && nextSelectedIds.length === 0) {
      selectionMode = false;
    }
  });

  function getSheetHref(sheet: Sheet) {
    return collectionPath
      ? `/app/${collectionPath}/s-${sheet.slug}`
      : `/app/s-${sheet.slug}`;
  }

  async function onFileChange(event: Event) {
    const target = event.target as HTMLInputElement;

    if (!target.files || target.files.length === 0) {
      return;
    }

    try {
      await onUpload(Array.from(target.files));
    } finally {
      target.value = "";
    }
  }

  function clearLongPressTimer() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    pendingLongPress = null;
  }

  function scheduleClickSuppressionReset(sheetId: string) {
    if (suppressClickResetTimer) {
      clearTimeout(suppressClickResetTimer);
    }

    // Keep suppression only long enough to swallow the click produced by the same long-press gesture.
    suppressClickResetTimer = setTimeout(() => {
      if (suppressClickSheetId === sheetId) {
        suppressClickSheetId = null;
      }
      suppressClickResetTimer = null;
    }, CLICK_SUPPRESSION_WINDOW_MS);
  }

  function clearClickSuppressionResetTimer() {
    if (suppressClickResetTimer) {
      clearTimeout(suppressClickResetTimer);
      suppressClickResetTimer = null;
    }
  }

  function enterSelectionMode(
    sheetId: string,
    options: { suppressNextClick?: boolean } = {},
  ) {
    selectionMode = true;
    selectedSheetIds = [sheetId];
    if (options.suppressNextClick) {
      suppressClickSheetId = sheetId;
      scheduleClickSuppressionReset(sheetId);
    } else {
      suppressClickSheetId = null;
      clearClickSuppressionResetTimer();
    }
  }

  function clearSelectionMode() {
    selectionMode = false;
    selectedSheetIds = [];
    suppressClickSheetId = null;
    clearClickSuppressionResetTimer();
  }

  function toggleSheetSelection(sheetId: string) {
    let next = selectedSheetIds;
    if (selectedSheetIds.includes(sheetId)) {
      next = selectedSheetIds.filter((id) => id !== sheetId);
    } else {
      next = [...selectedSheetIds, sheetId];
    }

    selectedSheetIds = next;
    if (next.length === 0) {
      selectionMode = false;
    }
  }

  function handleSheetPointerDown(event: PointerEvent, sheetId: string) {
    if (selectionMode || event.button !== 0) {
      return;
    }

    clearLongPressTimer();
    pendingLongPress = {
      sheetId,
      startX: event.clientX,
      startY: event.clientY,
    };

    longPressTimer = setTimeout(() => {
      if (pendingLongPress?.sheetId !== sheetId) {
        return;
      }
      enterSelectionMode(sheetId, { suppressNextClick: true });
      clearLongPressTimer();
    }, LONG_PRESS_MS);
  }

  function handleSheetPointerMove(event: PointerEvent) {
    if (!pendingLongPress) {
      return;
    }

    const horizontalMove = event.clientX - pendingLongPress.startX;
    const verticalMove = event.clientY - pendingLongPress.startY;
    const moveDistance = Math.hypot(horizontalMove, verticalMove);
    if (moveDistance > LONG_PRESS_MOVE_THRESHOLD_PX) {
      clearLongPressTimer();
    }
  }

  function handleSheetClick(event: MouseEvent, sheetId: string) {
    if (suppressClickSheetId === sheetId) {
      event.preventDefault();
      suppressClickSheetId = null;
      clearClickSuppressionResetTimer();
      return;
    }

    if (!selectionMode) {
      return;
    }

    event.preventDefault();
    toggleSheetSelection(sheetId);
  }

  function handleSheetKeydown(event: KeyboardEvent, sheetId: string) {
    if (!selectionMode) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleSheetSelection(sheetId);
    }
  }

  function handleBulkMoveRequest() {
    if (selectedSheets.length === 0) {
      return;
    }

    onBulkMoveRequest([...selectedSheets]);
  }

  function handleBulkDeleteRequest() {
    if (selectedSheets.length === 0) {
      return;
    }

    onBulkDeleteRequest([...selectedSheets]);
  }

  function handleSelectRequest(sheetId: string) {
    enterSelectionMode(sheetId);
  }

  function isSheetSelected(sheetId: string) {
    return selectedSheetIds.includes(sheetId);
  }

  function handleToggleSelectRequest(sheetId: string) {
    if (selectionMode) {
      toggleSheetSelection(sheetId);
      return;
    }

    handleSelectRequest(sheetId);
  }

  onDestroy(() => {
    clearLongPressTimer();
    clearClickSuppressionResetTimer();
  });
</script>

<div>
  <div class="flex items-center gap-3 mb-4">
    <FileText class="w-5 h-5 text-muted-foreground" />
    <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
  </div>

  <div
    class="flex flex-wrap gap-3 sm:gap-4 {selectionMode
      ? 'pb-32 sm:pb-28'
      : ''}"
  >
    <UploadCard {uploading} disabled={uploadsDisabled} onClick={() => fileInput?.click()} />
    {#each sheets as sheet (sheet.id)}
      <a
        href={getSheetHref(sheet)}
        class="block w-36 sm:w-40"
        onpointerdown={(event) => handleSheetPointerDown(event, sheet.id)}
        onpointermove={(event) => handleSheetPointerMove(event)}
        onpointerup={clearLongPressTimer}
        onpointerleave={clearLongPressTimer}
        onpointercancel={clearLongPressTimer}
        onclick={(event) => handleSheetClick(event, sheet.id)}
        onkeydown={(event) => handleSheetKeydown(event, sheet.id)}
      >
        <ContextMenu.Root>
          <ContextMenu.Trigger class="contents">
            <Card {sheet} selectionMode={selectionMode} selected={isSheetSelected(sheet.id)} />
          </ContextMenu.Trigger>
          <ContextMenu.Content class="w-52">
            <ContextMenu.Item onclick={() => handleToggleSelectRequest(sheet.id)}>
              {isSheetSelected(sheet.id) ? "Deselect" : "Select"}
            </ContextMenu.Item>
            {#if selectionMode}
              <ContextMenu.Separator />
              <ContextMenu.Item onclick={handleBulkMoveRequest} disabled={selectedCount === 0}>
                Move selected
              </ContextMenu.Item>
              <ContextMenu.Item
                onclick={handleBulkDeleteRequest}
                variant="destructive"
                disabled={selectedCount === 0}
              >
                Delete selected
              </ContextMenu.Item>
              <ContextMenu.Separator />
              <ContextMenu.Item onclick={clearSelectionMode}>
                Cancel selection
              </ContextMenu.Item>
            {:else}
              <ContextMenu.Separator />
              <ContextMenu.Item onclick={() => onRenameRequest(sheet)}>
                Rename
              </ContextMenu.Item>
              <ContextMenu.Item onclick={() => onMoveRequest(sheet)}>
                Move to collection
              </ContextMenu.Item>
              <ContextMenu.Item onclick={() => onDeleteRequest(sheet)} variant="destructive">
                Delete
              </ContextMenu.Item>
            {/if}
          </ContextMenu.Content>
        </ContextMenu.Root>
      </a>
    {/each}
  </div>

  {#if selectionMode}
    <div
      class="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-xl rounded-xl border bg-card/95 px-3 py-2 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-card/85"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-sm font-medium">{selectedCount} selected</p>
        <div class="flex items-center gap-2">
          <Button variant="outline" size="sm" onclick={clearSelectionMode}>Cancel</Button>
          <Button
            variant="outline"
            size="sm"
            onclick={handleBulkMoveRequest}
            disabled={selectedCount === 0}
          >
            Move
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onclick={handleBulkDeleteRequest}
            disabled={selectedCount === 0}
          >
            Delete
          </Button>
        </div>
      </div>
    </div>
  {/if}
</div>

<input
  bind:this={fileInput}
  type="file"
  multiple
  disabled={uploadsDisabled}
  class="hidden"
  onchange={(event) => onFileChange(event)}
  accept=".pdf,image/*"
/>
