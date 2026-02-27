<script lang="ts">
  import { Spinner } from "$lib/components/ui/spinner";
  import { Button } from "$lib/components/ui/button";
  import {
    PROBLEM_STATE,
    type ProblemState,
  } from "$lib/features/problems/problem-state";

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

  const isProblemPending = $derived(problemState === PROBLEM_STATE.PENDING);
  const isProblemGenerating = $derived(
    problemState === PROBLEM_STATE.SOLVING ||
      problemState === PROBLEM_STATE.PROCESSING,
  );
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

{#if isProblemPending}
  <p class="text-sm text-muted-foreground inline-flex items-center gap-1">
    Waiting in solving queue
    <Spinner class="size-3.5" />
  </p>
{:else if isProblemGenerating}
  <p class="text-sm text-muted-foreground inline-flex items-center gap-1">
    Generating solution and hints
    <Spinner class="size-3.5" />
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


