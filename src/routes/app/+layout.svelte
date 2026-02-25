<script lang="ts">
  import type { Snippet } from "svelte";
  import { getAppViewer } from "$lib/app/api.remote";
  import GridBackground from "$lib/components/GridBackground.svelte";

  const _viewer = $derived(await getAppViewer());
  let { children }: { children: Snippet } = $props();
</script>

<div
  class="relative min-h-screen bg-background text-foreground overflow-hidden"
>
  <GridBackground />

  <div class="relative z-10">
    {@render children()}
  </div>
</div>
