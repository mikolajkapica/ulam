<script lang="ts">
  import FileDropZone from "$lib/components/ui/file-drop-zone/file-drop-zone.svelte";

  let {
    loading,
    error,
    onUpload,
  }: {
    loading: boolean;
    error: string | null;
    onUpload: (files: File[]) => Promise<void>;
  } = $props();
</script>

<div class="flex-1 flex flex-col items-center justify-center p-4">
  <div class="w-full max-w-lg space-y-6 text-center">
    <FileDropZone disabled={loading} {onUpload} />
    {#if error}
      <p class="text-destructive text-sm">{error}</p>
    {/if}
    {#if loading}
      <p class="animate-pulse text-sm">Extracting problems...</p>
    {/if}
  </div>
</div>
