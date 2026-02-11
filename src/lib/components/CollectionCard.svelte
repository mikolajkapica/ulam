<script lang="ts">
  import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
  import type { Collection } from "@/db/schema";
  import { hslColors } from "@/utils";

  type TextbookColor = {
    bgFrom: string;
    bgTo: string;
    spine: string;
    accent: string;
    line: string;
    id: string;
  };

  const TEXTBOOK_COLORS: readonly TextbookColor[] = [
    { ...hslColors(346), id: "rose", line: "#be185d" },
    { ...hslColors(160), id: "emerald", line: "#059669" },
    { ...hslColors(239), id: "indigo", line: "#4f46e5" },
    { ...hslColors(38), id: "amber", line: "#d97706" },
    { ...hslColors(199), id: "sky", line: "#0284c7" },
    { ...hslColors(263), id: "violet", line: "#7c3aed" },
    { ...hslColors(25), id: "orange", line: "#ea580c" },
  ];

  function getTextbookColorById(colorId: string): TextbookColor {
    if (colorId.startsWith("custom:")) {
      const hue = parseInt(colorId.substring(7));
      return { ...hslColors(hue), id: colorId };
    }
    return TEXTBOOK_COLORS.find((c) => c.id === colorId) || TEXTBOOK_COLORS[0];
  }

  type CollectionWithCounts = Collection & { sheetCount: number; problemCount: number };

  const {
    collection,
    onNavigate = (_name: string) => {},
    onRename = () => {},
    onChangeColor = () => {},
    onDelete = () => {},
  } = $props<{
    collection: Collection & { sheetCount: number };
    onNavigate?: (collectionName: string) => void;
    onRename?: (collection: CollectionWithCounts) => void;
    onChangeColor?: (collection: CollectionWithCounts) => void;
    onDelete?: (collection: CollectionWithCounts) => void;
  }>();

  const colors = $derived(getTextbookColorById(collection.color));
</script>

<ContextMenu.Root>
  <ContextMenu.Trigger
    class="group relative cursor-pointer w-full h-70 perspective-midrange hover:[&_.textbook-body]:-rotate-y-6 hover:[&_.textbook-body]:shadow-[8px_8px_20px_rgba(0,0,0,0.3)]"
    onclick={() => onNavigate(collection.name)}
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
      onclick={() => onRename(collection)}
      onkeydown={(e) => {
        if (e.key === "Enter") onRename(collection);
      }}
    >
      Rename
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={() => onChangeColor(collection)}
      onkeydown={(e) => {
        if (e.key === "Enter") onChangeColor(collection);
      }}
    >
      Change color
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={() => onDelete(collection)}
      onkeydown={(e) => {
        if (e.key === "Enter") onDelete(collection);
      }}
    >
      Delete
    </ContextMenu.Item>
  </ContextMenu.Content>
</ContextMenu.Root>
