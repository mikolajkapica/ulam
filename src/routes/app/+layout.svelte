<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy, onMount } from "svelte";
  import GridBackground from "$lib/components/grid-background.svelte";
  import {
    getRememberedUserId,
    rememberUserProfile,
    startSync,
    stopSync,
    syncState,
  } from "$lib/features/sync/client";
  import { authClient } from "$lib/features/auth/client";

  let {
    children,
  }: {
    children: Snippet;
  } = $props();

  onMount(() => {
    const rememberedUserId = getRememberedUserId();
    if (rememberedUserId) {
      startSync(rememberedUserId);
    }

    void (async () => {
      if (!navigator.onLine) {
        return;
      }

      try {
        const session = await authClient.getSession();
        const sessionUser = session.data?.user;
        const sessionUserId = sessionUser?.id;
        if (sessionUserId) {
          rememberUserProfile({
            id: sessionUserId,
            name: sessionUser.name ?? null,
            email: sessionUser.email ?? null,
            image: sessionUser.image ?? null,
          });
          startSync(sessionUserId);
        }
      } catch {
        // Ignore session lookup errors; offline-first UI can still run from local data.
      }
    })();
  });

  onDestroy(() => {
    stopSync();
  });
</script>

<div class="relative min-h-screen bg-background text-foreground">
  <GridBackground />

  <div
    class="fixed right-3 top-3 z-50 rounded-md border bg-background/90 px-2 py-1 text-xs"
  >
    {#if $syncState.status === "offline"}
      Offline
    {:else if $syncState.status === "syncing"}
      Syncing...
    {:else if $syncState.status === "error"}
      Sync error
    {:else if $syncState.pendingCount > 0}
      Pending {$syncState.pendingCount}
    {:else}
      Synced
    {/if}
  </div>

  <div class="relative z-10">
    {@render children()}
  </div>
</div>
