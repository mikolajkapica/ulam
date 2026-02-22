<script lang="ts">
  import { authClient } from "$lib/auth-client";
  import { Button } from "$lib/components/ui/button";
  import { Github } from "@lucide/svelte";
  import { onMount } from "svelte";
  import { toast } from "svelte-sonner";

  const session = authClient.useSession();
  let isSigningIn = $state(false);
  let isPasskeyBusy = $state(false);
  let isAutoFillReady = $state(false);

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
        callbackURL: "/home",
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
      const { error } = await authClient.signIn.passkey({
        autoFill: true,
      });

      if (error) {
        onError(error, error.message ?? "Passkey sign-in failed");
      } else {
        window.location.href = "/home";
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

  onMount(async () => {
    if (
      "PublicKeyCredential" in window &&
      typeof PublicKeyCredential.isConditionalMediationAvailable === "function"
    ) {
      isAutoFillReady =
        await PublicKeyCredential.isConditionalMediationAvailable();
    }
  });
</script>

<section class="auth-surface">
  <div class="auth-shell">
    <div class="auth-card">
      <div class="auth-brand">
        <span class="auth-logo">Ulam</span>
        <p class="auth-subtitle">
          Secure access with passkeys or social login.
        </p>
      </div>

      {#if $session.data}
        <div class="auth-session">
          <div>
            <p class="auth-welcome">You are signed in</p>
            <p class="auth-user">
              {$session.data.user.email ?? $session.data.user.name}
            </p>
          </div>
          <Button variant="secondary" onclick={handleSignOut}>Sign out</Button>
        </div>

        <div class="auth-divider">
          <span>Manage passkeys</span>
        </div>

        <Button
          variant="outline"
          class="auth-action"
          onclick={handlePasskeyRegister}
          disabled={isPasskeyBusy}
        >
          Add a passkey
        </Button>
      {:else}
        <div class="auth-actions">
          <Button
            class="auth-action"
            onclick={() => handleOAuth("google")}
            disabled={isSigningIn}
          >
            Continue with Google
          </Button>
          <Button
            variant="outline"
            class="auth-action"
            onclick={() => handleOAuth("github")}
            disabled={isSigningIn}
          >
            <Github class="w-4 h-4" />
            Continue with GitHub
          </Button>
          <Button
            variant="secondary"
            class="auth-action"
            onclick={handlePasskeySignIn}
            disabled={isPasskeyBusy}
          >
            {isAutoFillReady ? "Use passkey (auto)" : "Use passkey"}
          </Button>
        </div>
      {/if}
    </div>

    <div class="auth-side">
      <h2>Passkeys first.</h2>
      <p>
        Sign in instantly with biometrics or a hardware key. Link Google or
        GitHub for quick onboarding.
      </p>
      <div class="auth-steps">
        <div>
          <span>1</span>
          <p>Create a passkey once. No passwords needed.</p>
        </div>
        <div>
          <span>2</span>
          <p>Use it across devices with built-in sync.</p>
        </div>
        <div>
          <span>3</span>
          <p>Stay signed in securely for your sessions.</p>
        </div>
      </div>
    </div>
  </div>
</section>

<style>
  :global(body) {
    background: radial-gradient(circle at top, #f2ede6, #cfd9e0 55%, #b3b7c2);
  }

  .auth-surface {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 48px 24px;
  }

  .auth-shell {
    display: grid;
    grid-template-columns: minmax(0, 420px) minmax(0, 420px);
    gap: 32px;
    width: min(980px, 100%);
  }

  .auth-card {
    background: #fefbf8;
    border-radius: 24px;
    padding: 32px;
    box-shadow: 0 25px 60px -30px rgba(27, 39, 60, 0.4);
    border: 1px solid rgba(64, 49, 33, 0.08);
  }

  .auth-brand {
    margin-bottom: 28px;
  }

  .auth-logo {
    display: inline-flex;
    font-size: 1.75rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: #2c241c;
  }

  .auth-subtitle {
    color: #4d4a45;
    margin-top: 8px;
    font-size: 0.95rem;
  }

  .auth-actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  :global(.auth-action) {
    width: 100%;
    justify-content: center;
  }

  .auth-session {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 24px;
  }

  .auth-welcome {
    font-size: 0.95rem;
    color: #4d4a45;
  }

  .auth-user {
    font-size: 1.05rem;
    font-weight: 600;
    color: #1f1b16;
  }

  .auth-divider {
    display: flex;
    align-items: center;
    gap: 12px;
    color: #7b6f63;
    margin: 20px 0;
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  .auth-divider::before,
  .auth-divider::after {
    content: "";
    flex: 1;
    height: 1px;
    background: rgba(123, 111, 99, 0.3);
  }

  .auth-side {
    background: rgba(20, 25, 35, 0.85);
    color: #f4f1ec;
    border-radius: 24px;
    padding: 32px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 16px;
    box-shadow: inset 0 0 60px rgba(255, 255, 255, 0.03);
  }

  .auth-side h2 {
    font-size: 1.6rem;
    letter-spacing: -0.02em;
  }

  .auth-side p {
    color: rgba(244, 241, 236, 0.85);
    line-height: 1.5;
  }

  .auth-steps {
    display: grid;
    gap: 14px;
    margin-top: 10px;
  }

  .auth-steps div {
    display: flex;
    gap: 12px;
    align-items: start;
  }

  .auth-steps span {
    width: 28px;
    height: 28px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.15);
    display: grid;
    place-items: center;
    font-weight: 600;
  }

  @media (max-width: 900px) {
    .auth-shell {
      grid-template-columns: 1fr;
    }

    .auth-side {
      order: -1;
    }
  }
</style>
