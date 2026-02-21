<script lang="ts">
  import { browser } from "$app/environment";
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();

  let mounted = $state(false);

  $effect(() => {
    if (browser) {
      mounted = true;
    }
  });
</script>

{#if mounted}
  {@render children()}
{/if}
