<script lang="ts">
  import { page } from "$app/state";
  import ClientOnly from "$lib/components/ClientOnly.svelte";
  import HandwritingInput from "$lib/components/HandwritingInput/HandwritingInput.svelte";
  import { Button } from "$lib/components/ui/button";
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "$lib/components/ui/tabs";
  import TextareaWithLineNumbers from "$lib/components/TextareaWithLineNumbers.svelte";
  import { runRemoteAction, renderMarkdown } from "$lib/utils";
  import AnimatedEllipsis from "$lib/components/AnimatedEllipsis.svelte";
  import {
    checkAnswer,
    getProblemByPath,
    retryProblemSolving,
    updateProblemInputMode,
    updateProblemUserDrawing,
    updateProblemUserSolution,
  } from "$lib/problems/api.remote";
  import {
    FEEDBACK_HEADING_BY_VERDICT,
    FEEDBACK_TONE_BY_VERDICT,
  } from "$lib/problems/feedback";
  import {
    drawingFingerprint,
    getDrawingImageBase64,
    parseStoredStrokes,
    toPersistedStrokes,
  } from "$lib/problems/drawing";
  import {
    getSubmissionForFeedback,
    normalizeSubmissionMode,
  } from "$lib/problems/submission";
  import type { Feedback, SubmissionMode } from "$lib/problems/types";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import type { Stroke } from "$lib/components/HandwritingInput/types";

  const TEXT_SAVE_DEBOUNCE_MS = 350;
  const DRAWING_SAVE_DEBOUNCE_MS = 350;
  const INPUT_MODE_SAVE_DEBOUNCE_MS = 150;

  // 1) Resolve route params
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

  // 2) Load current problem + keep it fresh while backend is working
  const problemRequest = $derived(
    getProblemByPath({ collectionPath, sheetSlug, problemId }),
  );
  const problem = $derived(await problemRequest);
  const isProblemPending = $derived(problem.state === "pending");
  const isProblemGenerating = $derived(
    problem.state === "solving" || problem.state === "processing",
  );
  const isProblemFailed = $derived(problem.state === "failed");

  usePollingRefresh({
    shouldPoll: () => isProblemPending || isProblemGenerating,
    refresh: () => problemRequest.refresh(),
  });

  // 3) Local editable draft for this problem
  const initialDraft = (() => ({
    problemId: problem.id,
    userSolution: problem.userSolution ?? "",
    userDrawing: parseStoredStrokes(problem.userDrawing),
    inputMode: normalizeSubmissionMode(problem.lastInputMode),
  }))();

  let activeProblemId = $state(initialDraft.problemId);
  let userSolution = $state(initialDraft.userSolution);
  let drawingStrokes = $state<Stroke[]>(initialDraft.userDrawing);
  let lastDrawingFingerprint = $state(
    drawingFingerprint(initialDraft.userDrawing),
  );
  let inputMode = $state<SubmissionMode>(initialDraft.inputMode);
  let isChecking = $state(false);
  let isRetrying = $state(false);
  let feedback = $state<Feedback | null>(null);

  // 4) Render-ready derived values
  const renderedStatementHtml = $derived(renderMarkdown(problem.statement));
  const renderedHintSteps = $derived(
    (problem.hintSteps ?? []).map((step) => ({
      key: step,
      html: renderMarkdown(step),
    })),
  );
  const renderedSolutionHtml = $derived(
    renderMarkdown(problem.agentSolution ?? ""),
  );
  const renderedFeedbackDetails = $derived(
    feedback ? renderMarkdown(feedback.details) : "",
  );
  const hasAgentSolution = $derived(Boolean(problem.agentSolution));
  const persistedInputMode = $derived(
    normalizeSubmissionMode(problem.lastInputMode),
  );
  const shouldShowHintsSection = $derived(
    renderedHintSteps.length > 0 || hasAgentSolution,
  );
  const canCheckAnswer = $derived(
    Boolean(
      !isChecking &&
      hasAgentSolution &&
      (inputMode === "text"
        ? userSolution.trim().length > 0
        : drawingStrokes.length > 0),
    ),
  );

  // 5) Reset local draft when route points at a different problem
  $effect(() => {
    if (problem.id === activeProblemId) {
      return;
    }

    activeProblemId = problem.id;
    userSolution = problem.userSolution ?? "";
    drawingStrokes = parseStoredStrokes(problem.userDrawing);
    lastDrawingFingerprint = drawingFingerprint(drawingStrokes);
    inputMode = persistedInputMode;
    feedback = null;
  });

  // 6) Persist text draft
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
    }, TEXT_SAVE_DEBOUNCE_MS);

    return () => clearTimeout(saveTimeout);
  });

  // 7) Persist input mode
  $effect(() => {
    if (activeProblemId !== problem.id) {
      return;
    }

    if (inputMode === persistedInputMode) {
      return;
    }

    const saveTimeout = setTimeout(() => {
      void updateProblemInputMode({
        id: problem.id,
        inputMode,
      });
    }, INPUT_MODE_SAVE_DEBOUNCE_MS);

    return () => clearTimeout(saveTimeout);
  });

  // 8) Persist drawing draft
  $effect(() => {
    if (activeProblemId !== problem.id) {
      return;
    }

    const persistedDrawing = parseStoredStrokes(problem.userDrawing);
    const currentDrawingFingerprint = drawingFingerprint(drawingStrokes);
    const persistedDrawingFingerprint = drawingFingerprint(persistedDrawing);
    if (currentDrawingFingerprint === persistedDrawingFingerprint) {
      return;
    }

    const saveTimeout = setTimeout(() => {
      void updateProblemUserDrawing({
        id: problem.id,
        userDrawing: toPersistedStrokes(drawingStrokes),
      });
    }, DRAWING_SAVE_DEBOUNCE_MS);

    return () => clearTimeout(saveTimeout);
  });

  // 9) Clear feedback whenever drawing changes
  $effect(() => {
    if (activeProblemId !== problem.id) {
      return;
    }

    const currentFingerprint = drawingFingerprint(drawingStrokes);
    if (currentFingerprint === lastDrawingFingerprint) {
      return;
    }

    lastDrawingFingerprint = currentFingerprint;
    feedback = null;
  });

  // 10) User actions
  async function handleCheckAnswer() {
    const agentSolution = problem.agentSolution;
    const submission = getSubmissionForFeedback(inputMode, userSolution);
    if (!submission || !agentSolution || isChecking) {
      return;
    }

    isChecking = true;
    let drawingImageData: string | undefined;
    if (inputMode === "draw") {
      drawingImageData = getDrawingImageBase64(drawingStrokes);
      if (!drawingImageData) {
        isChecking = false;
        return;
      }
    }

    try {
      const result = await runRemoteAction({
        action: () =>
          checkAnswer({
            statement: problem.statement,
            agentSolution,
            userSolution: submission,
            submissionMode: inputMode,
            drawingImageData,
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
        problemRequest.refresh();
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

    <section
      class="rounded-lg border border-border bg-background p-4 space-y-3"
    >
      <Tabs bind:value={inputMode}>
        <TabsList>
          <TabsTrigger value="text">Text</TabsTrigger>
          <TabsTrigger value="draw">Canvas</TabsTrigger>
        </TabsList>
        <p class="text-xs text-muted-foreground mt-1">
          Text = keyboard input. Canvas = freehand writing and sketches.
        </p>

        <TabsContent value="text">
          <TextareaWithLineNumbers
            bind:value={userSolution}
            oninput={() => (feedback = null)}
            placeholder="Write your solution..."
            class="min-h-72 resize-y font-mono"
            spellcheck="false"
          />
        </TabsContent>

        <TabsContent value="draw">
          <div class="h-112 overflow-hidden rounded-md border border-border">
            <ClientOnly>
              <HandwritingInput bind:strokes={drawingStrokes} />
            </ClientOnly>
          </div>
        </TabsContent>
      </Tabs>

      <div class="flex items-center justify-between gap-3">
        <Button onclick={handleCheckAnswer} disabled={!canCheckAnswer}>
          {isChecking ? "Checking..." : "Get feedback"}
        </Button>
        {#if !hasAgentSolution}
          <p class="text-xs text-muted-foreground">
            Feedback will be available once the model solution is ready.
          </p>
        {/if}
      </div>
    </section>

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
      <section
        class={`rounded-md p-4 ${FEEDBACK_TONE_BY_VERDICT[feedback.verdict]}`}
      >
        <h3 class="font-semibold mb-2">
          {FEEDBACK_HEADING_BY_VERDICT[feedback.verdict]}
        </h3>
        <div class="prose prose-sm max-w-none dark:prose-invert">
          {@html renderedFeedbackDetails}
        </div>
      </section>
    {/if}

    {#if shouldShowHintsSection}
      <section class="space-y-3 pb-4">
        {#each renderedHintSteps as step, index (step.key)}
          <details
            class="rounded-lg border border-border bg-background px-4 py-3"
          >
            <summary class="cursor-pointer text-sm font-medium">
              Hint step {index + 1}
            </summary>
            <div class="prose prose-sm max-w-none dark:prose-invert mt-3">
              {@html step.html}
            </div>
          </details>
        {/each}

        {#if problem.agentSolution}
          <details
            class="rounded-lg border border-border bg-background px-4 py-3"
          >
            <summary class="cursor-pointer text-sm font-medium"
              >Solution</summary
            >
            <div
              class="prose prose-sm max-w-none dark:prose-invert mt-3 leading-8"
            >
              {@html renderedSolutionHtml}
            </div>
          </details>
        {/if}
      </section>
    {/if}
  </div>
</div>
