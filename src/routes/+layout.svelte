<script module lang="ts">
  import { marked } from "marked";
  import markedKatex from "marked-katex-extension";

  let markedInitialized = false;

  export function initMarked() {
    if (markedInitialized) return;
    markedInitialized = true;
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
  }
</script>

<script lang="ts">
  import "../app.css";
  import { ModeWatcher } from "mode-watcher";
  import { Toaster } from "$lib/components/ui/sonner";

  initMarked();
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

<main class="min-h-screen">
  {@render children()}
</main>

<style>
  main {
    padding-left: env(safe-area-inset-left);
    padding-right: env(safe-area-inset-right);
  }
</style>
