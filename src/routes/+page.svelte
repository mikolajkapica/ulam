<script lang="ts">
  import { authClient } from "$lib/auth-client";
  import { Button } from "$lib/components/ui/button";
  import { ArrowRight, Github } from "@lucide/svelte";

  const session = authClient.useSession();

  const handleOAuth = async (provider: "github" | "google") => {
    await authClient.signIn.social({
      provider,
      callbackURL: "/home",
    });
  };
</script>

<section class="hero">
  <div class="hero-content">
    <p class="hero-label">Ulam</p>
    <h1>Smarter sheets for mathematical problem solving.</h1>
    <p class="hero-copy">
      Keep your collections, sheets, and hints organized. Sign in with Google,
      GitHub, or a passkey to pick up where you left off.
    </p>
    {#if $session.data}
      <Button class="hero-cta" href="/home" aria-label="Open workspace">
        Enter your workspace
        <ArrowRight class="w-4 h-4" />
      </Button>
    {:else}
      <div class="hero-actions">
        <Button class="hero-cta" href="/auth">
          Continue with passkey
          <ArrowRight class="w-4 h-4" />
        </Button>
        <Button
          variant="outline"
          class="hero-secondary"
          onclick={() => handleOAuth("google")}
        >
          Continue with Google
        </Button>
        <Button
          variant="outline"
          class="hero-secondary"
          onclick={() => handleOAuth("github")}
        >
          <Github class="w-4 h-4" />
          Continue with GitHub
        </Button>
      </div>
    {/if}
  </div>
  <div class="hero-panel">
    <div>
      <p class="panel-title">Passkeys ready</p>
      <p class="panel-copy">
        Use biometrics or security keys. No passwords to remember.
      </p>
    </div>
    <div>
      <p class="panel-title">Google + GitHub</p>
      <p class="panel-copy">
        Link social identities to your workspace for quick sign in.
      </p>
    </div>
    <div>
      <p class="panel-title">All collections synced</p>
      <p class="panel-copy">Everything you save stays with your account.</p>
    </div>
  </div>
</section>

<style>
  :global(body) {
    background: radial-gradient(circle at top, #f0f4f8, #d8e1ea 50%, #c7ccd6);
  }

  .hero {
    min-height: 100vh;
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr);
    gap: 32px;
    align-items: center;
    padding: 80px 10vw;
  }

  .hero-label {
    text-transform: uppercase;
    letter-spacing: 0.3em;
    font-size: 0.7rem;
    color: #4a5a6a;
  }

  h1 {
    font-size: clamp(2.4rem, 4vw, 3.4rem);
    line-height: 1.05;
    margin: 12px 0 18px;
    color: #1b1f25;
  }

  .hero-copy {
    font-size: 1.05rem;
    color: #3b4755;
    max-width: 460px;
  }

  .hero-actions {
    display: grid;
    gap: 12px;
    max-width: 320px;
    margin-top: 28px;
  }

  :global(.hero-cta) {
    width: 100%;
    justify-content: center;
  }

  :global(.hero-secondary) {
    width: 100%;
    justify-content: center;
  }

  .hero-panel {
    background: rgba(20, 30, 44, 0.88);
    color: #f5f7f9;
    border-radius: 28px;
    padding: 32px;
    display: grid;
    gap: 24px;
  }

  .panel-title {
    font-weight: 600;
    margin-bottom: 6px;
  }

  .panel-copy {
    color: rgba(245, 247, 249, 0.78);
    line-height: 1.5;
  }

  @media (max-width: 900px) {
    .hero {
      grid-template-columns: 1fr;
      padding: 64px 24px;
    }
  }
</style>
