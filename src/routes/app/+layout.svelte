<script lang="ts">
  import type { Snippet } from "svelte";
  import GridBackground from "$lib/components/grid-background.svelte";

  let { children }: { children: Snippet } = $props();
</script>

<div class="relative min-h-screen bg-background text-foreground">
  <GridBackground />

  <div class="relative z-10">
    {@render children()}
  </div>
</div>
