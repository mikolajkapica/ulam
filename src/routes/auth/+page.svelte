<script lang="ts">
  import { authClient } from "$lib/auth/client";
  import { Button } from "$lib/components/ui/button";
  import { ArrowRight, Github, LogOut } from "@lucide/svelte";
  import { toast } from "svelte-sonner";

  const session = authClient.useSession();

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
  <!-- Subtle Grid Background -->
  <div
    class="pointer-events-none absolute inset-0 z-0 flex justify-center opacity-30 mask-[linear-gradient(to_bottom,white,transparent)]"
  >
    <div
      class="absolute inset-0 bg-[linear-gradient(to_right,#8080801a_1px,transparent_1px),linear-gradient(to_bottom,#8080801a_1px,transparent_1px)] bg-size-[24px_24px]"
    ></div>
  </div>

  <div
    class="relative z-10 w-full max-w-md border border-border/50 bg-border/50 shadow-2xl"
  >
    <!-- Auth Forms -->
    <div class="bg-background p-10 flex flex-col justify-center">
      <div class="w-full mx-auto">
        <div class="mb-10 text-center">
          <h1 class="text-3xl font-bold tracking-tight mb-2">Ulam</h1>
          <p class="text-sm text-muted-foreground font-medium">
            Intelligence, structured. Log in to your workspace.
          </p>
        </div>

        {#if $session.data}
          <div class="space-y-6">
            <div
              class="flex items-center gap-4 p-4 border border-border/50 rounded-sm bg-muted/10"
            >
              <div
                class="w-12 h-12 rounded-sm bg-background border border-border/50 flex items-center justify-center overflow-hidden shrink-0"
              >
                {#if $session.data.user.image}
                  <img
                    src={$session.data.user.image}
                    alt="Avatar"
                    class="w-full h-full object-cover"
                  />
                {:else}
                  <span class="text-xl font-bold">
                    {$session.data.user.email?.[0].toUpperCase() ??
                      $session.data.user.name?.[0].toUpperCase() ??
                      "U"}
                  </span>
                {/if}
              </div>
              <div class="flex-1 truncate text-left">
                <p class="font-bold text-sm truncate">
                  {$session.data.user.name ?? "User"}
                </p>
                <p class="text-xs text-muted-foreground truncate font-medium">
                  {$session.data.user.email}
                </p>
              </div>
            </div>

            <div class="space-y-3 pt-2">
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
          <div class="space-y-4">
            <Button
              variant="outline"
              class="w-full h-12 text-sm font-bold uppercase tracking-wider rounded-sm border-border/50 hover:bg-muted/10 justify-start px-6 group"
              onclick={() => handleOAuth("google")}
              disabled={isLoading}
            >
              <svg
                class="w-5 h-5 mr-3 transition-transform group-hover:scale-110"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.16C1.43 8.55 1 10.22 1 12s.43 3.45 1.16 4.93l2.85-2.22.83-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.07l3.68 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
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
