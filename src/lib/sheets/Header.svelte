<script lang="ts">
  import type { Collection } from "$lib/server/db/schema";
  import { ChevronLeft, FileText } from "@lucide/svelte";
  import { invalidateAll } from "$app/navigation";

  const {
    showCollectionHeader = false,
    collection,
    sheetsCount,
    className,
  } = $props<{
    showCollectionHeader?: boolean;
    collection?: Collection;
    sheetsCount: number;
    className?: string;
  }>();
</script>

<div class={className}>
  {#if showCollectionHeader && collection}
    <div class="mx-auto px-4 mb-8 max-w-7xl">
      <div class="flex items-center gap-3">
        <a
          href="/"
          onclick={invalidateAll}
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
</div>
