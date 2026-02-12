<script lang="ts">
  import { Upload } from "@lucide/svelte";

  let {
    uploading,
    onClick,
  }: {
    uploading: boolean;
    onClick: () => void;
  } = $props();
</script>

<button
  onclick={onClick}
  disabled={uploading}
  class="group relative flex flex-col items-center justify-center rounded-lg border border-dashed border-muted-foreground/25 bg-card text-card-foreground overflow-hidden transition-colors hover:bg-accent/50 hover:border-muted-foreground/50 cursor-pointer min-h-87.5 disabled:opacity-50 disabled:cursor-not-allowed"
>
  {#if uploading}
    <div class="flex flex-col items-center gap-3">
      <div
        class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
      ></div>
      <span class="text-sm text-muted-foreground">Processing...</span>
    </div>
  {:else}
    <div class="flex flex-col items-center gap-3">
      <Upload class="h-8 w-8 text-muted-foreground" />
      <span class="text-sm text-muted-foreground">Upload sheet</span>
    </div>
  {/if}
</button>

<style>
  .min-h-87\.5 {
    min-height: 21.875rem;
  }
</style>
