<script lang="ts">
  import { authClient } from "$lib/auth-client";
  import { Button } from "$lib/components/ui/button";
  import {
    Github,
    Fingerprint,
    LogOut,
    KeyRound,
    Grid,
    ArrowRight,
    Loader2,
  } from "@lucide/svelte";
  import { toast } from "svelte-sonner";

  const session = authClient.useSession();
  let isSigningIn = $state(false);
  let isPasskeyBusy = $state(false);

  const onError = (error: unknown, fallback: string) => {
    const message =
      error && typeof error === "object" && "message" in error
        ? String(error.message)
        : fallback;
    toast(message);
  };

  const handleOAuth = async (provider: "github" | "google") => {
    isSigningIn = true;
    try {
      await authClient.signIn.social({
        provider,
        callbackURL: "/app",
      });
    } catch (error) {
      onError(error, `Failed to sign in with ${provider}`);
    } finally {
      isSigningIn = false;
    }
  };

  const handlePasskeySignIn = async () => {
    isPasskeyBusy = true;
    try {
      const { error } = await authClient.signIn.passkey();

      if (error) {
        onError(error, error.message ?? "Passkey sign-in failed");
      } else {
        window.location.href = "/app";
      }
    } catch (error) {
      onError(error, "Passkey sign-in failed");
    } finally {
      isPasskeyBusy = false;
    }
  };

  const handlePasskeyRegister = async () => {
    isPasskeyBusy = true;
    try {
      const { error } = await authClient.passkey.addPasskey({
        name: "Primary device",
      });

      if (error) {
        onError(error, error.message ?? "Passkey registration failed");
      } else {
        toast("Passkey added");
        await authClient.getSession();
      }
    } catch (error) {
      onError(error, "Passkey registration failed");
    } finally {
      isPasskeyBusy = false;
    }
  };

  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          window.location.reload();
        },
      },
    });
  };
</script>

<div class="min-h-screen w-full bg-background flex items-center justify-center p-4 sm:p-8 relative overflow-hidden selection:bg-primary/20">
  <!-- Atmospheric Background -->
  <div class="absolute inset-0 z-0 overflow-hidden pointer-events-none">
    <!-- Grid Pattern -->
    <div class="absolute inset-0 bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%20width%3D%2232%22%20height%3D%2232%22%20fill%3D%22none%22%20stroke%3D%22currentColor%22%3E%3Cpath%20d%3D%22M0%20.5H31.5V32%22%20stroke-opacity%3D%220.1%22%2F%3E%3C%2Fsvg%3E')] bg-[length:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_80%)]"></div>
    <!-- Glowing Orbs -->
    <div class="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/3 animate-pulse-slow"></div>
    <div class="absolute bottom-0 left-0 w-[600px] h-[600px] bg-chart-2/10 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/3 animate-pulse-slow" style="animation-delay: 2s;"></div>
  </div>

  <!-- Main Card -->
  <div class="w-full max-w-[1000px] bg-card/60 backdrop-blur-2xl border border-border/50 rounded-[2.5rem] shadow-2xl overflow-hidden relative z-10 grid lg:grid-cols-2 animate-in fade-in zoom-in-95 duration-700">
    
    <!-- Info Side -->
    <div class="p-10 lg:p-14 flex flex-col justify-between bg-muted/30 border-b lg:border-b-0 lg:border-r border-border/50 relative overflow-hidden">
      <div class="relative z-10 flex flex-col h-full">
        <div class="flex items-center gap-3 font-bold text-2xl tracking-tighter animate-slide-up-fade">
          <div class="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-md shadow-primary/20">
            <Grid class="w-5 h-5" />
          </div>
          Ulam
        </div>
        
        <div class="mt-20 lg:mt-32 space-y-6 animate-slide-up-fade delay-100">
          <h2 class="text-4xl lg:text-5xl font-bold tracking-tight text-foreground leading-[1.1]">
            Intelligence,<br/>
            <span class="text-muted-foreground">structured.</span>
          </h2>
          <p class="text-lg text-muted-foreground leading-relaxed max-w-md">
            Sign in instantly with biometrics or a hardware key. Link Google or GitHub for quick onboarding.
          </p>
        </div>

        <div class="mt-16 lg:mt-auto space-y-6 animate-slide-up-fade delay-200 lg:pb-0 pb-8">
          <div class="flex items-start gap-4 text-sm text-muted-foreground">
            <div class="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 font-semibold text-xs mt-0.5 border border-primary/20">1</div>
            <p>Create a passkey once. No passwords needed.</p>
          </div>
          <div class="flex items-start gap-4 text-sm text-muted-foreground">
            <div class="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 font-semibold text-xs mt-0.5 border border-primary/20">2</div>
            <p>Use it across devices with built-in sync.</p>
          </div>
          <div class="flex items-start gap-4 text-sm text-muted-foreground">
            <div class="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 font-semibold text-xs mt-0.5 border border-primary/20">3</div>
            <p>Stay signed in securely for your sessions.</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Auth Side -->
    <div class="p-10 lg:p-16 flex flex-col justify-center relative">
      <div class="max-w-[360px] w-full mx-auto animate-slide-up-fade delay-300">
        {#if $session.data}
          <!-- Signed in state -->
          <div class="text-center mb-10">
            <div class="w-24 h-24 mx-auto rounded-full bg-gradient-to-tr from-primary/20 to-primary/5 p-1 mb-6 shadow-xl shadow-primary/5">
              <div class="w-full h-full rounded-full bg-card border-2 border-background flex items-center justify-center overflow-hidden">
                {#if $session.data.user.image}
                  <img src={$session.data.user.image} alt="Avatar" class="w-full h-full object-cover" />
                {:else}
                  <span class="text-3xl font-bold text-primary">
                    {$session.data.user.email?.[0].toUpperCase() ?? $session.data.user.name?.[0].toUpperCase() ?? 'U'}
                  </span>
                {/if}
              </div>
            </div>
            <h3 class="text-2xl font-semibold tracking-tight">Welcome back</h3>
            <p class="text-sm text-muted-foreground mt-2 font-medium">{$session.data.user.email ?? $session.data.user.name}</p>
          </div>

          <div class="space-y-3">
            <Button 
              class="w-full h-12 text-base font-medium shadow-md transition-all hover:shadow-primary/20"
              onclick={() => window.location.href = '/app'}
            >
              Go to Workspace
              <ArrowRight class="w-4 h-4 ml-2" />
            </Button>

            <Button
              variant="outline"
              class="w-full h-12 text-base font-medium bg-background/50 hover:bg-muted/50"
              onclick={handlePasskeyRegister}
              disabled={isPasskeyBusy}
            >
              {#if isPasskeyBusy}
                <Loader2 class="w-4 h-4 mr-2 animate-spin" />
              {:else}
                <KeyRound class="w-4 h-4 mr-2" />
              {/if}
              Add a Passkey
            </Button>

            <Button 
              variant="ghost" 
              class="w-full h-12 text-base font-medium text-muted-foreground hover:text-foreground mt-4" 
              onclick={handleSignOut}
            >
              <LogOut class="w-4 h-4 mr-2" />
              Sign out
            </Button>
          </div>
        {:else}
          <!-- Actions -->
          <div class="text-center mb-10">
            <h3 class="text-2xl font-semibold tracking-tight">Access Ulam</h3>
            <p class="text-sm text-muted-foreground mt-2">Choose your preferred method</p>
          </div>

          <div class="space-y-4">
            <Button 
              variant="outline" 
              class="w-full h-12 text-base font-medium transition-all bg-background/50 hover:bg-muted/50 relative overflow-hidden group border-border/60 hover:border-border"
              onclick={() => handleOAuth("google")}
              disabled={isSigningIn}
            >
              <svg class="w-5 h-5 mr-3 transition-transform group-hover:scale-110" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.16C1.43 8.55 1 10.22 1 12s.43 3.45 1.16 4.93l2.85-2.22.83-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.07l3.68 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </Button>
            
            <Button 
              variant="outline" 
              class="w-full h-12 text-base font-medium transition-all bg-background/50 hover:bg-muted/50 group border-border/60 hover:border-border"
              onclick={() => handleOAuth("github")}
              disabled={isSigningIn}
            >
              <Github class="w-5 h-5 mr-3 transition-transform group-hover:scale-110" />
              Continue with GitHub
            </Button>

            <div class="relative my-8">
              <div class="absolute inset-0 flex items-center">
                <span class="w-full border-t border-border/60"></span>
              </div>
              <div class="relative flex justify-center text-xs uppercase">
                <span class="bg-card/60 px-3 text-muted-foreground font-semibold tracking-widest backdrop-blur-sm">Or</span>
              </div>
            </div>

            <Button 
              class="w-full h-12 text-base font-medium shadow-md transition-all hover:shadow-primary/20 group"
              onclick={handlePasskeySignIn}
              disabled={isPasskeyBusy}
            >
              {#if isPasskeyBusy}
                <Loader2 class="w-5 h-5 mr-3 animate-spin" />
              {:else}
                <Fingerprint class="w-5 h-5 mr-3 transition-transform group-hover:scale-110" />
              {/if}
              Use Passkey
            </Button>
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>

<style>
  @keyframes slideUpFade {
    from {
      opacity: 0;
      transform: translateY(24px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .animate-slide-up-fade {
    animation: slideUpFade 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    opacity: 0;
  }

  .delay-100 { animation-delay: 100ms; }
  .delay-200 { animation-delay: 200ms; }
  .delay-300 { animation-delay: 300ms; }

  @keyframes pulse-slow {
    0%, 100% {
      opacity: 1;
      transform: scale(1) translate(var(--tw-translate-x, 0), var(--tw-translate-y, 0));
    }
    50% {
      opacity: 0.7;
      transform: scale(1.05) translate(var(--tw-translate-x, 0), var(--tw-translate-y, 0));
    }
  }

  .animate-pulse-slow {
    animation: pulse-slow 8s ease-in-out infinite;
  }
</style>
