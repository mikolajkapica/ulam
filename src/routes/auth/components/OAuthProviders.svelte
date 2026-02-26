<script lang="ts">
  import Google from "$lib/components/icons/Google.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Github } from "@lucide/svelte";

  type OAuthProvider = "github" | "google";

  let {
    onOAuth,
    isLoading = false,
  }: {
    onOAuth: (provider: OAuthProvider) => void;
    isLoading?: boolean;
  } = $props();

  function handleOAuth(provider: OAuthProvider) {
    if (isLoading) {
      return;
    }
    onOAuth(provider);
  }
</script>

<div class="space-y-4" aria-label="Sign in providers">
  <Button
    variant="outline"
    class="w-full h-12 text-sm font-bold uppercase tracking-wider rounded-sm border-border/50 hover:bg-muted/10 justify-start px-6 group"
    onclick={() => handleOAuth("google")}
    disabled={isLoading}
  >
    <Google class="w-5 h-5 mr-3 transition-transform group-hover:scale-110" />
    Continue with Google
  </Button>

  <Button
    variant="outline"
    class="w-full h-12 text-sm font-bold uppercase tracking-wider rounded-sm border-border/50 hover:bg-muted/10 justify-start px-6 group"
    onclick={() => handleOAuth("github")}
    disabled={isLoading}
  >
    <Github class="w-5 h-5 mr-3 transition-transform group-hover:scale-110" />
    Continue with GitHub
  </Button>
</div>
