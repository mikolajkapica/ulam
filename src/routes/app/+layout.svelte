<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy, onMount } from "svelte";
  import GridBackground from "$lib/components/grid-background.svelte";
  import {
    clearRememberedUserId,
    getRememberedUserId,
    rememberUserProfile,
    startSync,
    stopSync,
  } from "$lib/features/sync/client";
  import { authClient } from "$lib/features/auth/client";

  let {
    children,
  }: {
    children: Snippet;
  } = $props();

  onMount(() => {
    const rememberedUserId = getRememberedUserId();
    void (async () => {
      if (!navigator.onLine) {
        if (rememberedUserId) {
          startSync(rememberedUserId);
        }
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
        } else {
          // Session cookie is missing/expired: stop background sync retries.
          clearRememberedUserId();
          await stopSync();
        }
      } catch {
        if (rememberedUserId) {
          startSync(rememberedUserId);
        }
      }
    })();
  });

  onDestroy(() => {
    stopSync();
  });
</script>

<div class="relative min-h-screen bg-background text-foreground">
  <GridBackground />

  <div class="relative z-10">
    {@render children()}
  </div>
</div>
