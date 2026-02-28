<script lang="ts">
  import Loader2 from "@lucide/svelte/icons/loader-2";
  import { SHEET_STATE } from "$lib/features/sheets/sheet-state";
  import type { Sheet } from "$lib/server/db/schema";

  let { sheet } = $props<{
    sheet: Sheet;
  }>();
</script>

<div
  class="group relative flex flex-col rounded-lg border bg-card text-card-foreground overflow-hidden transition-colors hover:bg-accent/50 cursor-pointer w-36 h-52 max-w-full sm:w-40 sm:h-60"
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
      {#if sheet.state === SHEET_STATE.PROCESSING}
        <Loader2 class="w-4 h-4 animate-spin text-primary" />
      {/if}
    </div>
  </div>
</div>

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


