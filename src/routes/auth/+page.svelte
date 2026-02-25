<script lang="ts">
  import { authClient } from "$lib/auth/client";
  import { Button } from "$lib/components/ui/button";
  import GridBackground from "$lib/components/GridBackground.svelte";
  import Google from "$lib/components/icons/Google.svelte";
  import { ArrowRight, Github, LogOut } from "@lucide/svelte";
  import { toast } from "svelte-sonner";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  let isLoading = $state(false);

  const handleOAuth = async (provider: "github" | "google") => {
    await authClient.signIn.social(
      {
        provider,
        callbackURL: "/app",
      },
      {
        onRequest: () => {
          isLoading = true;
        },
        onError: (error) => {
          toast(error.error.message || `Failed to sign in with ${provider}`);
        },
        onResponse: () => {
          isLoading = false;
        },
      },
    );
  };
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
                onclick={() =>
                  authClient.signOut({
                    fetchOptions: { onSuccess: () => window.location.reload() },
                  })}
              >
                <LogOut class="w-4 h-4" /> Sign out
              </Button>
            </div>
          </div>
        {:else}
          <div class="space-y-4" aria-label="Sign in providers">
            <Button
              variant="outline"
              class="w-full h-12 text-sm font-bold uppercase tracking-wider rounded-sm border-border/50 hover:bg-muted/10 justify-start px-6 group"
              onclick={() => handleOAuth("google")}
              disabled={isLoading}
            >
              <Google
                class="w-5 h-5 mr-3 transition-transform group-hover:scale-110"
              />
              Continue with Google
            </Button>

            <Button
              variant="outline"
              class="w-full h-12 text-sm font-bold uppercase tracking-wider rounded-sm border-border/50 hover:bg-muted/10 justify-start px-6 group"
              onclick={() => handleOAuth("github")}
              disabled={isLoading}
            >
              <Github
                class="w-5 h-5 mr-3 transition-transform group-hover:scale-110"
              />
              Continue with GitHub
            </Button>
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>
