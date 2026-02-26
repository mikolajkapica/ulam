<script lang="ts">
  import { page } from "$app/state";
  import ClientOnly from "$lib/components/ClientOnly.svelte";
  import type { Stroke } from "$lib/components/HandwritingInput/types";
  import HandwritingInput from "$lib/components/HandwritingInput/HandwritingInput.svelte";
  import { Button } from "$lib/components/ui/button";
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "$lib/components/ui/tabs";
  import TextareaWithLineNumbers from "$lib/components/TextareaWithLineNumbers.svelte";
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
    drawingFingerprint,
    getDrawingImageBase64,
    parseStoredStrokes,
    toPersistedStrokes,
  } from "$lib/problems/drawing";
  import {
    FEEDBACK_HEADING_BY_VERDICT,
    FEEDBACK_TONE_BY_VERDICT,
  } from "$lib/problems/feedback";
  import {
    getSubmissionForFeedback,
    normalizeSubmissionMode,
  } from "$lib/problems/submission";
  import type { Feedback, SubmissionMode } from "$lib/problems/types";
  import { renderMarkdown, runRemoteAction } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import { useDebounce, watch } from "runed";

  const TEXT_SAVE_DEBOUNCE_MS = 350;
  const DRAWING_SAVE_DEBOUNCE_MS = 350;
  const INPUT_MODE_SAVE_DEBOUNCE_MS = 150;

  // Route params
  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived.by(() => {
    if (!page.params.sheetSlug) throw new Error("Missing sheet slug");
    return page.params.sheetSlug;
  });
  const problemId = $derived.by(() => {
    if (!page.params.problemId) throw new Error("Missing problem id");
    return page.params.problemId;
  });

  const problemRequest = $derived(
    getProblemByPath({ collectionPath, sheetSlug, problemId }),
  );
  const problem = $derived(await problemRequest);

  let activeProblemId = $state("");
  let userSolution = $state("");
  let drawingStrokes = $state.raw<Stroke[]>([]);
  let inputMode = $state<SubmissionMode>("text");
  let isChecking = $state(false);
  let isRetrying = $state(false);
  let feedback = $state<Feedback | null>(null);
  let lastDrawingFingerprint = "";
  let persistedDrawingFingerprint = "";

  const debouncedSaveText = useDebounce(
    () => {
      if (!activeProblemId) return;
      void updateProblemUserSolution({
        id: activeProblemId,
        userSolution,
      });
    },
    () => TEXT_SAVE_DEBOUNCE_MS,
  );

  const debouncedSaveInputMode = useDebounce(
    () => {
      if (!activeProblemId) return;
      void updateProblemInputMode({
        id: activeProblemId,
        inputMode,
      });
    },
    () => INPUT_MODE_SAVE_DEBOUNCE_MS,
  );

  const debouncedSaveDrawing = useDebounce(
    () => {
      if (!activeProblemId) return;
      void updateProblemUserDrawing({
        id: activeProblemId,
        userDrawing: toPersistedStrokes(drawingStrokes),
      });
      persistedDrawingFingerprint = drawingFingerprint(drawingStrokes);
    },
    () => DRAWING_SAVE_DEBOUNCE_MS,
  );

  usePollingRefresh({
    shouldPoll: () => {
      const s = problem.state;
      return s === "pending" || s === "solving" || s === "processing";
    },
    refresh: () => problemRequest.refresh(),
  });

  watch(
    () => userSolution,
    () => {
      if (userSolution === (problem.userSolution ?? "")) {
        debouncedSaveText.cancel();
        return;
      }
      debouncedSaveText();
    },
    { lazy: true },
  );

  watch(
    () => inputMode,
    () => {
      if (inputMode === normalizeSubmissionMode(problem.lastInputMode)) {
        debouncedSaveInputMode.cancel();
        return;
      }
      debouncedSaveInputMode();
    },
    { lazy: true },
  );

  watch(
    () => drawingStrokes,
    () => {
      const currentFingerprint = drawingFingerprint(drawingStrokes);
      if (currentFingerprint !== lastDrawingFingerprint) {
        lastDrawingFingerprint = currentFingerprint;
        feedback = null;
      }

      if (currentFingerprint === persistedDrawingFingerprint) {
        debouncedSaveDrawing.cancel();
        return;
      }
      debouncedSaveDrawing();
    },
    { lazy: true },
  );

  $effect(() => {
    if (!problem.id || problem.id === activeProblemId) return;

    debouncedSaveText.cancel();
    debouncedSaveInputMode.cancel();
    debouncedSaveDrawing.cancel();

    activeProblemId = problem.id;
    userSolution = problem.userSolution ?? "";
    drawingStrokes = parseStoredStrokes(problem.userDrawing);
    lastDrawingFingerprint = drawingFingerprint(drawingStrokes);
    persistedDrawingFingerprint = lastDrawingFingerprint;
    inputMode = normalizeSubmissionMode(problem.lastInputMode);
    feedback = null;
  });

  $effect(() => () => {
    debouncedSaveText.cancel();
    debouncedSaveInputMode.cancel();
    debouncedSaveDrawing.cancel();
  });

  const canCheckAnswer = $derived(
    Boolean(
      !isChecking &&
      problem.agentSolution &&
      (inputMode === "text"
        ? userSolution.trim().length > 0
        : drawingStrokes.length > 0),
    ),
  );

  async function handleCheckAnswer() {
    const agentSolution = problem.agentSolution;
    const submission = getSubmissionForFeedback(inputMode, userSolution);
    if (!agentSolution || !submission || isChecking) return;

    isChecking = true;
    let drawingImageData: string | undefined;

    if (inputMode === "draw") {
      drawingImageData = getDrawingImageBase64(drawingStrokes);
      if (!drawingImageData) {
        isChecking = false;
        return;
      }
    }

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
      onFinally: () => {
        isChecking = false;
      },
    });

    if (result) feedback = result as Feedback;
  }

  async function handleRetry() {
    if (isRetrying) return;
    isRetrying = true;

    const result = await runRemoteAction({
      action: () =>
        retryProblemSolving({
          problemId: problem.id,
          statement: problem.statement,
        }),
      errorMessage: "Failed to retry problem solving.",
      onFinally: () => {
        isRetrying = false;
      },
    });

    if (result) problemRequest.refresh();
  }
</script>

<div class="h-full overflow-y-auto px-4 md:px-6 lg:px-8 py-4">
  <div class="mx-auto max-w-3xl space-y-6">
    <section
      class="prose prose-base max-w-none dark:prose-invert [&>p]:my-5 text-foreground"
    >
      {@html renderMarkdown(problem.statement || "")}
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
      <section
        class={`rounded-md p-4 ${FEEDBACK_TONE_BY_VERDICT[feedback.verdict]}`}
      >
        <h3 class="font-semibold mb-2">
          {FEEDBACK_HEADING_BY_VERDICT[feedback.verdict]}
        </h3>
        <div class="prose prose-sm max-w-none dark:prose-invert">
          {@html renderMarkdown(feedback.details)}
        </div>
      </section>
    {/if}

    {#if (problem.hintSteps ?? []).length > 0 || problem.agentSolution}
      <section class="space-y-3 pb-4">
        {#each problem.hintSteps ?? [] as step, index (step)}
          <details
            class="rounded-lg border border-border bg-background px-4 py-3"
          >
            <summary class="cursor-pointer text-sm font-medium">
              Hint step {index + 1}
            </summary>
            <div class="prose prose-sm max-w-none dark:prose-invert mt-3">
              {@html renderMarkdown(step)}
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
              {@html renderMarkdown(problem.agentSolution)}
            </div>
          </details>
        {/if}
      </section>
    {/if}
  </div>
</div>
