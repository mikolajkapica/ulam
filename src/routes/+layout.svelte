<script lang="ts">
  import "../app.css";
  import favicon from "$lib/assets/favicon.svg";
  import "@fontsource-variable/instrument-sans";
  import { ModeWatcher } from "mode-watcher";
  import { Toaster } from "$lib/components/ui/sonner/index.js";
  import * as Tooltip from "$lib/components/ui/tooltip/index.js";

  const { children } = $props();
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
  <style>
    body {
      font-family: "Instrument Sans Variable", sans-serif;
    }
  </style>
</svelte:head>

<ModeWatcher />
<Toaster />

<Tooltip.Provider>
  {@render children()}
</Tooltip.Provider>
