<script lang="ts">
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import type { SheetWithCount } from "$lib/server/db";
  import { Loader2 } from "@lucide/svelte";

  const {
    sheet,
    showMoveToCollection = false,
    showRemoveFromCollection = false,
    minHeightClass = "min-h-90",
    onRename = () => {},
    onMoveToCollection = () => {},
    onDelete = () => {},
    onRemoveFromCollection = () => {},
    isProcessing = false,
  } = $props<{
    sheet: SheetWithCount;
    showMoveToCollection?: boolean;
    showRemoveFromCollection?: boolean;
    minHeightClass?: string;
    onRename?: (sheet: SheetWithCount) => void;
    onMoveToCollection?: (sheet: SheetWithCount) => void;
    onDelete?: (sheet: SheetWithCount) => void;
    onRemoveFromCollection?: (sheet: SheetWithCount) => void;
    isProcessing?: boolean;
  }>();
</script>

<a href="/{sheet.id}" class="block">
  <ContextMenu.Root>
    <ContextMenu.Trigger
      class="group relative flex flex-col rounded-lg border bg-card text-card-foreground overflow-hidden transition-colors hover:bg-accent/50 cursor-pointer"
    >
      <div
        class="absolute inset-y-0 left-0 w-1.5 bg-muted-foreground/20 group-hover:bg-muted-foreground/30 transition-colors pointer-events-none"
      ></div>

      <div
        class={`ruled-lines ${minHeightClass} pl-5 pr-3.5 pt-4 pb-4 flex flex-col justify-between`}
      >
        <span class="text-sm font-semibold leading-snug line-clamp-3">
          {sheet.name}
        </span>
        <div class="flex items-center justify-between mt-auto pt-2">
          <span class="text-xs text-muted-foreground">
            {new Date(sheet.createdAt).toLocaleDateString()}
          </span>
          {#if isProcessing}
            <div
              class="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <Loader2 class="w-3 h-3 animate-spin" />
              <span>Processing...</span>
            </div>
          {/if}
        </div>
      </div>
    </ContextMenu.Trigger>
    {#if !isProcessing}
      <ContextMenu.Content class="w-48">
        <ContextMenu.Item
          onclick={() => onRename(sheet)}
          onkeydown={(e) => {
            if (e.key === "Enter") onRename(sheet);
          }}
        >
          Rename
        </ContextMenu.Item>
        {#if showMoveToCollection}
          <ContextMenu.Item
            onclick={() => onMoveToCollection(sheet)}
            onkeydown={(e) => {
              if (e.key === "Enter") onMoveToCollection(sheet);
            }}
          >
            Move to collection
          </ContextMenu.Item>
        {/if}
        {#if showRemoveFromCollection}
          <ContextMenu.Item
            onclick={() => onRemoveFromCollection(sheet)}
            onkeydown={(e) => {
              if (e.key === "Enter") onRemoveFromCollection(sheet);
            }}
          >
            Remove from collection
          </ContextMenu.Item>
        {/if}
        <ContextMenu.Item
          onclick={() => onDelete(sheet)}
          onkeydown={(e) => {
            if (e.key === "Enter") onDelete(sheet);
          }}
        >
          Delete
        </ContextMenu.Item>
      </ContextMenu.Content>
    {/if}
  </ContextMenu.Root>
</a>

<style>
  .ruled-lines {
    background-image: repeating-linear-gradient(
      transparent,
      transparent 23px,
      var(--border) 23px,
      var(--border) 24px
    );
    background-position: 0 11px;
  }
</style>
