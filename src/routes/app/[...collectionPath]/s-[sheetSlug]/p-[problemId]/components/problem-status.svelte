<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import { PROBLEM_STATE, type ProblemState } from "$lib/domain";

  let {
    problemState,
    errorMessage,
    onRetry,
  }: {
    problemState: ProblemState;
    errorMessage: string | null;
    onRetry: () => Promise<boolean>;
  } = $props();

  let isRetrying = $state(false);

  const isProblemFailed = $derived(problemState === PROBLEM_STATE.FAILED);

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

{#if isProblemFailed}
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
