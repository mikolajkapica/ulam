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

  // Configure marked to convert single newlines to <br> tags
  marked.setOptions({
    breaks: true,
    gfm: true,
  });

  // Wrap parse to unescape \n sequences
  const originalParse = marked.parse.bind(marked);
  marked.parse = (src: string | undefined | null) => {
    if (!src) return "";
    // Convert literal \n to actual newlines
    const unescaped = src.replace(/\\n/g, "\n");
    return originalParse(unescaped);
  };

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
