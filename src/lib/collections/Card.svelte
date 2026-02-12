<script lang="ts">
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import type { Collection } from "$lib/server/db/schema";
  import { textBookColors } from "./utils";
  import RenameCollectionDialog from "./dialogs/RenameCollectionDialog.svelte";
  import DeleteCollectionDialog from "./dialogs/DeleteCollectionDialog.svelte";
  import ChangeCollectionColorDialog from "./dialogs/ChangeCollectionColorDialog.svelte";

  const { collection } = $props<{
    collection: Collection;
  }>();

  const colors = $derived(textBookColors(collection.colorHue));

  let renameDialogOpen: { open(): void } | undefined;
  let changeColorDialogOpen: { open(): void } | undefined;
  let deleteDialogOpen: { open(): void } | undefined;
</script>

<ContextMenu.Root>
  <ContextMenu.Trigger
    class="group relative cursor-pointer w-50 h-70 max-w-full perspective-midrange hover:[&_.textbook-body]:-rotate-y-6 hover:[&_.textbook-body]:shadow-[8px_8px_20px_rgba(0,0,0,0.3)] block"
  >
    <a href={`/c-${collection.slug}`} class="contents">
      <div
        class="textbook-body absolute inset-0 origin-left transition-all duration-300 ease-out transform-3d shadow-[4px_4px_12px_rgba(0,0,0,0.2)]"
      >
        <div
          class="absolute inset-0 rounded-r-lg overflow-hidden rounded-l-xs"
          style="background: linear-gradient(to bottom right, {colors.bgFrom}, {colors.bgTo})"
        >
          <div
            class="absolute inset-2.5 border border-white/15 pointer-events-none"
          ></div>

          <div
            class="absolute inset-6 flex flex-col justify-center items-center text-center"
          >
            <h3
              class="text-sm font-bold leading-snug uppercase tracking-wide max-w-full overflow-hidden line-clamp-4 [text-shadow:0_1px_2px_rgba(0,0,0,0.3)]"
              style="color: {colors.accent}"
            >
              {collection.name}
            </h3>
            <div
              class="mt-3 text-[0.7rem] font-medium opacity-80 tracking-wide"
              style="color: {colors.accent}"
            >
              {collection.sheetCount} sheet{collection.sheetCount !== 1
                ? "s"
                : ""}
            </div>
          </div>
        </div>
      </div>
    </a>
  </ContextMenu.Trigger>
  <ContextMenu.Content class="w-48">
    <ContextMenu.Item
      onclick={() => renameDialogOpen?.open()}
      onkeydown={(e) => {
        if (e.key === "Enter") renameDialogOpen?.open();
      }}
    >
      Rename
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={() => changeColorDialogOpen?.open()}
      onkeydown={(e) => {
        if (e.key === "Enter") changeColorDialogOpen?.open();
      }}
    >
      Change color
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={() => deleteDialogOpen?.open()}
      onkeydown={(e) => {
        if (e.key === "Enter") deleteDialogOpen?.open();
      }}
    >
      Delete
    </ContextMenu.Item>
  </ContextMenu.Content>
</ContextMenu.Root>

<RenameCollectionDialog {collection} bind:this={renameDialogOpen} />
<DeleteCollectionDialog {collection} bind:this={deleteDialogOpen} />
<ChangeCollectionColorDialog {collection} bind:this={changeColorDialogOpen} />
