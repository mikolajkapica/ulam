<script lang="ts">
  import { onDestroy } from "svelte";
  import { resolve } from "$app/paths";
  import Card from "./sheet-card.svelte";
  import UploadCard from "./upload-card.svelte";
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import { createSelectionGestureController } from "./selection-gesture";
  import { FileText } from "@lucide/svelte";
  import type { Sheet } from "$lib/server/db/schema";

  let {
    collectionPath,
    sheets,
    uploading,
    uploadsDisabled = false,
    onUpload,
    onRenameRequest,
    onDeleteRequest,
    onMoveRequest,
    selectionMode,
    selectedSheetIds,
    onEnterSelection,
    onToggleSelection,
    onClearSelection,
  } = $props<{
    collectionPath: string;
    sheets: Sheet[];
    uploading: boolean;
    uploadsDisabled?: boolean;
    onUpload: (files: File[]) => void | Promise<void>;
    onRenameRequest: (sheet: Sheet) => void;
    onDeleteRequest: (sheet: Sheet) => void;
    onMoveRequest: (sheet: Sheet) => void;
    selectionMode: boolean;
    selectedSheetIds: string[];
    onEnterSelection: (sheetId: string) => void;
    onToggleSelection: (sheetId: string) => void;
    onClearSelection: () => void;
  }>();

  let fileInput: HTMLInputElement | undefined;
  const selectionGesture = createSelectionGestureController({
    isSelectionMode: () => selectionMode,
    onEnterSelection: (sheetId) => onEnterSelection(sheetId),
    onToggleSelection: (sheetId) => onToggleSelection(sheetId),
  });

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

  function isSheetSelected(sheetId: string) {
    return selectedSheetIds.includes(sheetId);
  }

  function handleToggleSelectRequest(sheetId: string) {
    if (selectionMode) {
      onToggleSelection(sheetId);
      return;
    }

    onEnterSelection(sheetId);
  }

  onDestroy(() => {
    selectionGesture.destroy();
  });
</script>

<div>
  <div class="flex items-center gap-3 mb-4">
    <FileText class="w-5 h-5 text-muted-foreground" />
    <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
  </div>

  <div class="flex flex-wrap gap-3 sm:gap-4">
    <UploadCard {uploading} disabled={uploadsDisabled} onClick={() => fileInput?.click()} />
    {#each sheets as sheet (sheet.id)}
      <a
        href={resolve(
          collectionPath ? `/app/${collectionPath}/s-${sheet.slug}` : `/app/s-${sheet.slug}`,
        )}
        class="block w-36 sm:w-40"
        onpointerdown={(event) => selectionGesture.handlePointerDown(event, sheet.id)}
        onpointermove={(event) => selectionGesture.handlePointerMove(event)}
        onpointerup={selectionGesture.clearLongPressTimer}
        onpointerleave={selectionGesture.clearLongPressTimer}
        onpointercancel={selectionGesture.clearLongPressTimer}
        onclick={(event) => selectionGesture.handleClick(event, sheet.id)}
        onkeydown={(event) => selectionGesture.handleKeydown(event, sheet.id)}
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
              <ContextMenu.Item onclick={onClearSelection}>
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
