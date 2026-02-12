<script lang="ts">
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import type { Sheet, Collection } from "$lib/server/db/schema";
  import RenameSheetDialog from "./dialogs/RenameSheetDialog.svelte";
  import DeleteSheetDialog from "./dialogs/DeleteSheetDialog.svelte";
  import MoveSheetDialog from "./dialogs/MoveSheetDialog.svelte";

  let {
    sheet,
    collectionSlug,
    collections,
  }: {
    sheet: Sheet;
    collectionSlug: string | null;
    collections: Collection[];
  } = $props();

  let renameDialog: { open(): void } | undefined;
  let deleteDialog: { open(): void } | undefined;
  let moveDialog: { open(): void } | undefined;
</script>

<a
  href={collectionSlug
    ? `/c-${collectionSlug}/s-${sheet.slug}`
    : `/s-${sheet.slug}`}
>
  <ContextMenu.Root>
    <ContextMenu.Trigger
      class="group relative flex flex-col rounded-lg border bg-card text-card-foreground overflow-hidden transition-colors hover:bg-accent/50 cursor-pointer min-h-[350px]"
    >
      <!-- Left border accent -->
      <div
        class="absolute inset-y-0 left-0 w-1.5 bg-muted-foreground/20 group-hover:bg-muted-foreground/30 transition-colors pointer-events-none"
      ></div>

      <!-- Content -->
      <div
        class="ruled-lines pl-5 pr-3.5 pt-4 pb-4 flex flex-col justify-between flex-1"
      >
        <!-- Name -->
        <span class="text-sm font-semibold leading-snug line-clamp-3">
          {sheet.name}
        </span>

        <!-- Created at -->
        <div class="flex items-center justify-between mt-auto pt-2">
          <span class="text-xs text-muted-foreground">
            {new Date(sheet.createdAt).toLocaleDateString()}
          </span>
        </div>
      </div>
    </ContextMenu.Trigger>
    <ContextMenu.Content class="w-48">
      <ContextMenu.Item onclick={() => renameDialog?.open()}>
        Rename
      </ContextMenu.Item>
      {#if collections.length > 0}
        <ContextMenu.Item onclick={() => moveDialog?.open()}>
          Move to collection
        </ContextMenu.Item>
      {/if}
      <ContextMenu.Item onclick={() => deleteDialog?.open()}>
        Delete
      </ContextMenu.Item>
    </ContextMenu.Content>
  </ContextMenu.Root>
</a>

<RenameSheetDialog {sheet} bind:this={renameDialog} />
<DeleteSheetDialog {sheet} bind:this={deleteDialog} />
<MoveSheetDialog {sheet} {collections} bind:this={moveDialog} />

<style>
  .ruled-lines {
    background-image: repeating-linear-gradient(
      transparent,
      transparent 23px,
      var(--border) 23px,
      var(--border) 24px
    );
    background-position: 0 -10px;
  }
</style>
