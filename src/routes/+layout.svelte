<script lang="ts">
  import "../app.css";
  import { ModeWatcher } from "mode-watcher";
  import { Toaster } from "$lib/components/ui/sonner/index.js";
  import { stateStore } from "$lib/state.svelte";
  import { page } from "$app/state";
  import { marked } from "marked";
  import markedKatex from "marked-katex-extension";
  import "katex/dist/katex.min.css";

  marked.use(
    markedKatex({
      throwOnError: false,
    }),
  );

  $effect(() => {
    stateStore.init(page.params.sheetId);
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
  {#if stateStore.ready}
    {@render children()}
  {/if}
</main>
