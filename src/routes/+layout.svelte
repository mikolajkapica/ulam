<script lang="ts">
  import "../app.css";
  import { ModeWatcher } from "mode-watcher";
  import { Toaster } from "$lib/components/ui/sonner";
  import { marked } from "marked";
  import markedKatex from "marked-katex-extension";

  marked.use(
    markedKatex({
      throwOnError: false,
      nonStandard: true,
    }),
  );

  marked.setOptions({
    breaks: true,
    gfm: true,
  });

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
