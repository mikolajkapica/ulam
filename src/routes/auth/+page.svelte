<script lang="ts">
  import { authClient } from "$lib/features/auth/client";
  import { Button } from "$lib/components/ui/button";
  import GridBackground from "$lib/components/grid-background.svelte";
  import {
    clearRememberedUserId,
    clearRememberedUserProfile,
  } from "$lib/features/sync/client";
  import OAuthProviders from "./components/oauth-providers.svelte";
  import { ArrowRight, LogOut } from "@lucide/svelte";
  import { toast } from "svelte-sonner";

  let { data } = $props();

  type OAuthProvider = "github" | "google";
  let isOAuthLoading = $state(false);

  function handleOAuth(provider: OAuthProvider) {
    const fallbackError = `Failed to sign in with ${provider}`;

    authClient.signIn.social(
      {
        provider,
        callbackURL: "/app",
      },
      {
        onRequest: () => {
          isOAuthLoading = true;
        },
        onError: ({ error }) => {
          const message = error.message || fallbackError;
          console.error(message);
          toast.error(message);
        },
        onResponse: () => {
          isOAuthLoading = false;
        },
      },
    );
  }

  async function handleSignOut() {
    clearRememberedUserProfile();
    clearRememberedUserId();
    await authClient.signOut({
      fetchOptions: { onSuccess: () => window.location.reload() },
    });
  }
</script>

<div
  class="relative min-h-screen bg-background text-foreground selection:bg-foreground selection:text-background font-sans overflow-hidden flex flex-col items-center justify-center p-6"
>
  <GridBackground />

  <div
    class="relative z-10 w-full max-w-md border border-border/50 bg-border/50 shadow-2xl"
    aria-labelledby="auth-title"
  >
    <div class="bg-background p-10 flex flex-col justify-center">
      <div class="w-full mx-auto">
        <div class="mb-10 text-center">
          <h1 id="auth-title" class="text-3xl font-bold tracking-tight mb-2">
            Ulam
          </h1>
          <p class="text-sm text-muted-foreground font-medium">
            Intelligence, structured. Log in to your workspace.
          </p>
        </div>

        {#if data.user}
          <div class="space-y-6" aria-label="Signed in account">
            <div
              class="flex items-center gap-4 p-4 border border-border/50 rounded-sm bg-muted/10"
            >
              <div
                class="w-12 h-12 rounded-sm bg-background border border-border/50 flex items-center justify-center overflow-hidden shrink-0"
              >
                {#if data.user.image}
                  <img
                    src={data.user.image}
                    alt="Avatar"
                    class="w-full h-full object-cover"
                  />
                {:else}
                  <span class="text-xl font-bold">
                    {data.user.email?.[0].toUpperCase() ??
                      data.user.name?.[0].toUpperCase() ??
                      "U"}
                  </span>
                {/if}
              </div>
              <div class="flex-1 truncate text-left">
                <p class="font-bold text-sm truncate">
                  {data.user.name ?? "User"}
                </p>
                <p class="text-xs text-muted-foreground truncate font-medium">
                  {data.user.email}
                </p>
              </div>
            </div>

            <div class="space-y-3 pt-2" aria-label="Session actions">
              <Button
                class="w-full h-12 bg-foreground text-background hover:bg-foreground/90 font-bold text-sm uppercase tracking-wider rounded-sm gap-2"
                onclick={() => (window.location.href = "/app")}
              >
                Open App <ArrowRight class="w-4 h-4" />
              </Button>

              <Button
                variant="ghost"
                class="w-full h-12 text-sm font-bold uppercase tracking-wider rounded-sm text-muted-foreground hover:text-foreground gap-2 mt-4"
                onclick={handleSignOut}
              >
                <LogOut class="w-4 h-4" /> Sign out
              </Button>
            </div>
          </div>
        {:else}
          <OAuthProviders onOAuth={handleOAuth} isLoading={isOAuthLoading} />
        {/if}
      </div>
    </div>
  </div>
</div>
