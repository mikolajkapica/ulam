<script lang="ts">
  import Check from "@lucide/svelte/icons/check";
  import type { Collection } from "$lib/server/db/schema";
  import { hslToHex } from "$lib/utils";

  let { collection, selectionMode = false, selected = false } = $props<{
    collection: Collection;
    selectionMode?: boolean;
    selected?: boolean;
  }>();

  const colors = $derived.by(() => {
    const hue = collection.colorHue;
    return {
      bgFrom: hslToHex(hue, 75, 20),
      bgTo: hslToHex(hue, 80, 15),
      accent: hslToHex(hue, 60, 75),
    };
  });
</script>

<div
  class="group relative cursor-pointer w-36 h-52 max-w-full sm:w-40 sm:h-60 perspective-midrange hover:[&_.textbook-body]:-rotate-y-6 hover:[&_.textbook-body]:shadow-[8px_8px_20px_rgba(0,0,0,0.3)] block {selected
    ? 'ring-2 ring-primary rounded-r-lg'
    : ''}"
>
  {#if selectionMode}
    <div
      class="absolute top-2 right-2 w-5 h-5 rounded-full border flex items-center justify-center z-20 transition-colors {selected
        ? 'bg-primary text-primary-foreground border-primary'
        : 'bg-background/90 border-muted-foreground/30 text-transparent'}"
    >
      <Check class="w-3 h-3" />
    </div>
  {/if}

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
</div>
