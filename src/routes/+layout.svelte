<script lang="ts">
  import "../app.css";
  import { ModeWatcher } from "mode-watcher";
  import { Toaster } from "$lib/components/ui/sonner";

  const { children } = $props();
</script>

<svelte:head>
  <title>Ulam</title>
</svelte:head>

<ModeWatcher />
<Toaster />

<main class="min-h-screen">
  {@render children()}
</main>

<style>
  main {
    padding-left: env(safe-area-inset-left);
    padding-right: env(safe-area-inset-right);
  }
</style>
