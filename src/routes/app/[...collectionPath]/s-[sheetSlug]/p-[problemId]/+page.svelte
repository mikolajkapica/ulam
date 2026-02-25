<script lang="ts">
  import { page } from "$app/state";
  import { Button } from "$lib/components/ui/button";
  import { Textarea } from "$lib/components/ui/textarea";
  import { runRemoteAction, renderMarkdownWithKatex } from "$lib/utils";
  import AnimatedEllipsis from "@/components/AnimatedEllipsis.svelte";
  import {
    checkAnswer,
    getProblemByPath,
    retryProblemSolving,
    updateProblemUserSolution,
  } from "@/problems/api.remote";
  import { usePollingRefresh } from "@/utils/polling.svelte";

  type Feedback = {
    isCorrect: boolean;
    verdict: "correct" | "incorrect" | "partially_correct";
    details: string;
    confidence?: "high" | "medium" | "low";
  };

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived.by(() => {
    const slug = page.params.sheetSlug;
    if (!slug) {
      throw new Error("Missing sheet slug in URL parameters");
    }
    return slug;
  });

  const problemId = $derived.by(() => {
    const id = page.params.problemId;
    if (!id) {
      throw new Error("Missing problem id in URL parameters");
    }
    return id;
  });

  const problem = $derived(
    await getProblemByPath({ collectionPath, sheetSlug, problemId }),
  );

  usePollingRefresh({
    shouldPoll: () =>
      problem.state === "pending" ||
      problem.state === "solving" ||
      problem.state === "processing",
    refresh: () =>
      getProblemByPath({ collectionPath, sheetSlug, problemId }).refresh(),
  });

  function getInitialDraft() {
    return {
      problemId: problem.id,
      userSolution: problem.userSolution ?? "",
    };
  }

  const initialDraft = getInitialDraft();

  let activeProblemId = $state(initialDraft.problemId);
  let userSolution = $state(initialDraft.userSolution);
  let isChecking = $state(false);
  let isRetrying = $state(false);
  let feedback = $state<Feedback | null>(null);

  const renderedStatementHtml = $derived(
    renderMarkdownWithKatex(problem.statement),
  );
  const renderedHintSteps = $derived(
    (problem.hintSteps ?? []).map((step) => ({
      key: step,
      html: renderMarkdownWithKatex(step),
    })),
  );
  const renderedSolutionHtml = $derived(
    renderMarkdownWithKatex(problem.agentSolution ?? ""),
  );
  const renderedFeedbackDetails = $derived(
    feedback ? renderMarkdownWithKatex(feedback.details) : "",
  );
  const canCheckAnswer = $derived(
    Boolean(
      problem.agentSolution &&
      userSolution.trim().length > 0 &&
      !isChecking,
    ),
  );

  $effect(() => {
    if (problem.id === activeProblemId) {
      return;
    }

    activeProblemId = problem.id;
    userSolution = problem.userSolution ?? "";
    feedback = null;
  });

  $effect(() => {
    if (activeProblemId !== problem.id) {
      return;
    }

    if (userSolution === (problem.userSolution ?? "")) {
      return;
    }

    const saveTimeout = setTimeout(() => {
      void updateProblemUserSolution({
        id: problem.id,
        userSolution,
      });
    }, 350);

    return () => clearTimeout(saveTimeout);
  });

  function feedbackTone(verdict: Feedback["verdict"]) {
    if (verdict === "correct") {
      return "bg-muted text-foreground";
    }

    if (verdict === "partially_correct") {
      return "bg-amber-500/10 text-amber-700 dark:text-amber-300";
    }

    return "bg-destructive/10 text-destructive";
  }

  function feedbackHeading(verdict: Feedback["verdict"]) {
    if (verdict === "correct") {
      return "Correct";
    }
    if (verdict === "partially_correct") {
      return "Partially correct";
    }
    return "Incorrect";
  }

  async function handleCheckAnswer() {
    if (!canCheckAnswer || !problem.agentSolution) {
      return;
    }

    isChecking = true;
    try {
      const result = await runRemoteAction({
        action: () =>
          checkAnswer({
            statement: problem.statement,
            agentSolution: problem.agentSolution!,
            userSolution: userSolution.trim(),
          }),
        errorMessage: "Failed to check answer.",
      });

      if (result) {
        feedback = result as Feedback;
      }
    } finally {
      isChecking = false;
    }
  }

  async function handleRetry() {
    if (isRetrying) {
      return;
    }

    isRetrying = true;
    try {
      const result = await runRemoteAction({
        action: () =>
          retryProblemSolving({
            problemId: problem.id,
            statement: problem.statement,
          }),
        errorMessage: "Failed to retry problem solving.",
      });

      if (result) {
        getProblemByPath({ collectionPath, sheetSlug, problemId }).refresh();
      }
    } finally {
      isRetrying = false;
    }
  }
</script>

<div class="h-full overflow-y-auto px-4 md:px-6 lg:px-8 py-4">
  <div class="mx-auto max-w-3xl space-y-6">
    <section
      class="prose prose-base max-w-none dark:prose-invert [&>p]:my-5 text-foreground"
    >
      {@html renderedStatementHtml}
    </section>

    <section class="rounded-lg border border-border bg-background p-4 space-y-3">
      <Textarea
        bind:value={userSolution}
        oninput={() => (feedback = null)}
        placeholder="Write your solution..."
        class="min-h-72 resize-y font-mono"
        spellcheck="false"
      />

      <div class="flex items-center justify-between gap-3">
        <Button onclick={handleCheckAnswer} disabled={!canCheckAnswer}>
          {isChecking ? "Checking..." : "Get feedback"}
        </Button>
        {#if !problem.agentSolution}
          <p class="text-xs text-muted-foreground">
            Feedback will be available once the model solution is ready.
          </p>
        {/if}
      </div>
    </section>

    {#if problem.state === "pending"}
      <p class="text-sm text-muted-foreground">
        Waiting in solving queue<AnimatedEllipsis />
      </p>
    {:else if problem.state === "solving" || problem.state === "processing"}
      <p class="text-sm text-muted-foreground">
        Generating solution and hints<AnimatedEllipsis />
      </p>
    {:else if problem.state === "failed"}
      <div class="flex items-center gap-3">
        <p class="text-sm text-destructive">
          {problem.errorMessage || "Problem solving failed."}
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

    {#if feedback}
      <section class={`rounded-md p-4 ${feedbackTone(feedback.verdict)}`}>
        <h3 class="font-semibold mb-2">{feedbackHeading(feedback.verdict)}</h3>
        <div class="prose prose-sm max-w-none dark:prose-invert">
          {@html renderedFeedbackDetails}
        </div>
      </section>
    {/if}

    {#if renderedHintSteps.length > 0 || problem.agentSolution}
      <section class="space-y-3 pb-4">
        {#each renderedHintSteps as step, index (step.key)}
          <details class="rounded-lg border border-border bg-background px-4 py-3">
            <summary class="cursor-pointer text-sm font-medium">
              Hint step {index + 1}
            </summary>
            <div class="prose prose-sm max-w-none dark:prose-invert mt-3">
              {@html step.html}
            </div>
          </details>
        {/each}

        {#if problem.agentSolution}
          <details class="rounded-lg border border-border bg-background px-4 py-3">
            <summary class="cursor-pointer text-sm font-medium">Solution</summary>
            <div class="prose prose-sm max-w-none dark:prose-invert mt-3 leading-8">
              {@html renderedSolutionHtml}
            </div>
          </details>
        {/if}
      </section>
    {/if}
  </div>
</div>
