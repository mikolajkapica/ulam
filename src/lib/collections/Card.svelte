<script lang="ts">
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import type { Collection } from "$lib/server/db/schema";
  import Dialogs from "./Dialogs.svelte";
  import { textBookColors } from "./utils";

  const { collection } = $props<{
    collection: Collection;
  }>();

  const colors = $derived(textBookColors(collection.colorHue));

  let renameDialogOpen = $state(false);
  let deleteDialogOpen = $state(false);
  let changeColorDialogOpen = $state(false);
</script>

<ContextMenu.Root>
  <ContextMenu.Trigger
    class="group relative cursor-pointer w-full h-70 perspective-midrange hover:[&_.textbook-body]:-rotate-y-6 hover:[&_.textbook-body]:shadow-[8px_8px_20px_rgba(0,0,0,0.3)] block"
    onclick={() => (window.location.href = `/c-${collection.slug}`)}
  >
    <div
      class="textbook-body absolute inset-0 origin-left transition-all duration-300 ease-out transform-3d shadow-[4px_4px_12px_rgba(0,0,0,0.2)]"
    >
      <!-- Cover -->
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
  </ContextMenu.Trigger>
  <ContextMenu.Content class="w-48">
    <ContextMenu.Item
      onclick={() => (renameDialogOpen = true)}
      onkeydown={(e) => {
        if (e.key === "Enter") renameDialogOpen = true;
      }}
    >
      Rename
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={() => (changeColorDialogOpen = true)}
      onkeydown={(e) => {
        if (e.key === "Enter") changeColorDialogOpen = true;
      }}
    >
      Change color
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={() => (deleteDialogOpen = true)}
      onkeydown={(e) => {
        if (e.key === "Enter") deleteDialogOpen = true;
      }}
    >
      Delete
    </ContextMenu.Item>
  </ContextMenu.Content>
</ContextMenu.Root>

<Dialogs
  bind:renameDialogOpen
  bind:deleteDialogOpen
  bind:changeColorDialogOpen
  {collection}
/>
