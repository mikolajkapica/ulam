<script lang="ts">
  import "../app.css";
  import { ModeWatcher } from "mode-watcher";
  import { Toaster } from "$lib/components/ui/sonner/index.js";
  import * as Tooltip from "$lib/components/ui/tooltip/index.js";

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

<Tooltip.Provider>
  {@render children()}
</Tooltip.Provider>
