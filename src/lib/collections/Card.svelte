<script lang="ts">
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import type { Collection } from "$lib/server/db/schema";
  import { textBookColors } from "./utils";

  const { collection, onRename, onDelete, onChangeColor } = $props<{
    collection: Collection;
    onRename: () => void;
    onDelete: () => void;
    onChangeColor: () => void;
  }>();

  const colors = $derived(textBookColors(collection.colorHue));
</script>

<ContextMenu.Root>
  <ContextMenu.Trigger
    class="group relative cursor-pointer w-36 h-52 max-w-full sm:w-40 sm:h-60 perspective-midrange hover:[&_.textbook-body]:-rotate-y-6 hover:[&_.textbook-body]:shadow-[8px_8px_20px_rgba(0,0,0,0.3)] block"
  >
    <a href={`app/${collection.path}`} class="contents">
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
            class="absolute inset-4 flex flex-col justify-center items-center text-center"
          >
            <h3
              class="text-xs font-bold leading-tight uppercase tracking-wide px-2 overflow-hidden line-clamp-4 [text-shadow:0_1px_2px_rgba(0,0,0,0.3)]"
              style="color: {colors.accent}"
            >
              {collection.name}
            </h3>
          </div>
        </div>
      </div>
    </a>
  </ContextMenu.Trigger>
  <ContextMenu.Content class="w-48">
    <ContextMenu.Item
      onclick={onRename}
      onkeydown={(e) => {
        if (e.key === "Enter") onRename();
      }}
    >
      Rename
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={onChangeColor}
      onkeydown={(e) => {
        if (e.key === "Enter") onChangeColor();
      }}
    >
      Change color
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={onDelete}
      onkeydown={(e) => {
        if (e.key === "Enter") onDelete();
      }}
    >
      Delete
    </ContextMenu.Item>
  </ContextMenu.Content>
</ContextMenu.Root>
