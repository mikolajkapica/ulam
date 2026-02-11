<script lang="ts">
  import type { Collection } from "@/db/schema";
  import { hslColors } from "@/utils";
  import { ChevronLeft, FileText } from "@lucide/svelte";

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

  const {
    showCollectionHeader = false,
    collection,
    sheetsCount,
  } = $props<{
    showCollectionHeader?: boolean;
    collection?: Collection;
    sheetsCount: number;
  }>();

  const colors = $derived(
    showCollectionHeader && collection
      ? getTextbookColorById(collection.color)
      : null,
  );
</script>

{#if showCollectionHeader && collection}
  <div class="mb-8">
    {#if colors}
      <div
        class="h-1 w-screen full-bleed"
        style="background-color: {colors.line}"
      ></div>
    {/if}
  </div>
  <div class="mx-auto px-4 mb-8 max-w-7xl">
    <div class="flex items-center gap-3">
      <a
        href="/"
        class="flex items-center justify-center w-10 h-10 rounded-lg bg-card border hover:bg-accent/50 transition-colors"
      >
        <ChevronLeft class="w-5 h-5" />
      </a>
      <div>
        <h1 class="text-2xl font-bold tracking-tight">{collection.name}</h1>
        <p class="text-sm text-muted-foreground">
          {sheetsCount} sheet{sheetsCount !== 1 ? "s" : ""}
        </p>
      </div>
    </div>
  </div>
{:else}
  <div class="flex items-center gap-3 mb-6">
    <FileText class="w-5 h-5 text-muted-foreground" />
    <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
  </div>
{/if}

<style>
  .full-bleed {
    position: relative;
    left: 50%;
    right: 50%;
    margin-left: -50vw;
    margin-right: -50vw;
  }
</style>
