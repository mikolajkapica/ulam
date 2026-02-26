<script lang="ts">
  import AnimatedEllipsis from "$lib/components/animated-ellipsis.svelte";
  import { Button } from "$lib/components/ui/button";

  let {
    problemState,
    errorMessage,
    onRetry,
  }: {
    problemState: string;
    errorMessage: string | null;
    onRetry: () => Promise<boolean>;
  } = $props();

  let isRetrying = $state(false);

  const isProblemPending = $derived(problemState === "pending");
  const isProblemGenerating = $derived(
    problemState === "solving" || problemState === "processing",
  );
  const isProblemFailed = $derived(problemState === "failed");

  async function handleRetry() {
    if (isRetrying) {
      return;
    }

    isRetrying = true;
    try {
      await onRetry();
    } finally {
      isRetrying = false;
    }
  }
</script>

{#if isProblemPending}
  <p class="text-sm text-muted-foreground">
    Waiting in solving queue<AnimatedEllipsis />
  </p>
{:else if isProblemGenerating}
  <p class="text-sm text-muted-foreground">
    Generating solution and hints<AnimatedEllipsis />
  </p>
{:else if isProblemFailed}
  <div class="flex items-center gap-3">
    <p class="text-sm text-destructive">
      {errorMessage || "Problem solving failed."}
    </p>
    <Button
      variant="outline"
      size="sm"
      onclick={handleRetry}
      disabled={isRetrying}
    >
      {isRetrying ? "Retrying..." : "Retry"}
    </Button>
  </div>
{/if}
