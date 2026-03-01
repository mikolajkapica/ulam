<script lang="ts">
  import { browser, dev } from "$app/environment";
  import "../app.css";
  import { ModeWatcher } from "mode-watcher";
  import { onMount } from "svelte";
  import { Toaster } from "$lib/components/ui/sonner";

  const { children } = $props();

  onMount(() => {
    if (!browser || !("serviceWorker" in navigator)) {
      return;
    }

    const registerServiceWorker = async () => {
      if (dev) {
        try {
          await navigator.serviceWorker.register("/service-worker.js", {
            type: "module",
          });
          return;
        } catch {
          // Recover from previously registered non-module SW in local dev.
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(registrations.map((registration) => registration.unregister()));
          await navigator.serviceWorker.register("/service-worker.js", {
            type: "module",
          });
          return;
        }
      }

      await navigator.serviceWorker.register("/service-worker.js");
    };

    void registerServiceWorker();
  });
</script>

<svelte:head>
  <title>Ulam</title>
  <link rel="manifest" href="/site.webmanifest" />
  <meta name="theme-color" content="#0f172a" />
</svelte:head>

<ModeWatcher />
<Toaster />

<main>
  {@render children()}
</main>

<style>
  main {
    padding-left: env(safe-area-inset-left);
    padding-right: env(safe-area-inset-right);
  }
</style>
