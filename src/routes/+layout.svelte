<script lang="ts">
  import "../app.css";
  import { ModeWatcher } from "mode-watcher";
  import { Toaster } from "$lib/components/ui/sonner";
  import { marked } from "marked";
  import markedKatex from "marked-katex-extension";
  import UlamSpiralBackground from "$lib/components/UlamSpiralBackground.svelte";

  marked.use(markedKatex());

  const { children } = $props();
</script>

<svelte:head>
  <title>Ulam</title>
  <style>
    body {
      font-family: "Instrument Sans Variable", sans-serif;
    }
  </style>
</svelte:head>

<ModeWatcher />
<Toaster />

<main>
  {@render children()}
</main>
<!-- <footer class="relative h-34">
  <UlamSpiralBackground />
</footer> -->
