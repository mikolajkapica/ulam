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
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import type { Stroke } from "$lib/components/HandwritingInput/types";

  type SubmissionMode = "text" | "draw";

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

  function parseStoredStrokes(raw: unknown): Stroke[] {
    if (!raw) {
      return [];
    }

    let parsed: unknown;
    try {
      parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch {
      return [];
    }

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter((stroke): stroke is Stroke => {
        if (!stroke || typeof stroke !== "object") {
          return false;
        }

        const candidate = stroke as Partial<Stroke>;
        return (
          typeof candidate.id === "string" &&
          typeof candidate.color === "string" &&
          typeof candidate.size === "number" &&
          Array.isArray(candidate.points) &&
          candidate.points.every((point) => {
            if (!point || typeof point !== "object") {
              return false;
            }
            const candidatePoint = point as {
              x?: unknown;
              y?: unknown;
              pressure?: unknown;
            };
            return (
              typeof candidatePoint.x === "number" &&
              typeof candidatePoint.y === "number" &&
              typeof candidatePoint.pressure === "number"
            );
          })
        );
      })
      .map((stroke) => ({
        id: stroke.id,
        points: stroke.points.map((point) => ({
          x: point.x,
          y: point.y,
          pressure: point.pressure,
        })),
        color: stroke.color,
        size: stroke.size,
        pathData:
          typeof stroke.pathData === "string" ? stroke.pathData : undefined,
        maxY: typeof stroke.maxY === "number" ? stroke.maxY : undefined,
      }));
  }

  function toPersistedStrokes(strokes: Stroke[]) {
    return strokes.map((stroke) => ({
      id: stroke.id,
      points: stroke.points.map((point) => ({
        x: point.x,
        y: point.y,
        pressure: point.pressure,
      })),
      color: stroke.color,
      size: stroke.size,
    }));
  }

  function drawingFingerprint(strokes: Stroke[]) {
    return JSON.stringify(toPersistedStrokes(strokes));
  }

  function sampleStrokePoints(stroke: Stroke) {
    const step = Math.max(1, Math.ceil(stroke.points.length / 80));
    return stroke.points.filter(
      (_point, index) =>
        index % step === 0 || index === stroke.points.length - 1,
    );
  }

  function getDrawingImageBase64(strokes: Stroke[]) {
    if (typeof document === "undefined" || strokes.length === 0) {
      return undefined;
    }

    const sampledStrokes = strokes
      .map((stroke) => ({ ...stroke, points: sampleStrokePoints(stroke) }))
      .filter((stroke) => stroke.points.length > 0);

    if (sampledStrokes.length === 0) {
      return undefined;
    }

    const allPoints = sampledStrokes.flatMap((stroke) => stroke.points);
    const minX = Math.min(...allPoints.map((point) => point.x));
    const minY = Math.min(...allPoints.map((point) => point.y));
    const maxX = Math.max(...allPoints.map((point) => point.x));
    const maxY = Math.max(...allPoints.map((point) => point.y));
    const padding = 12;
    const width = Math.max(1, Math.ceil(maxX - minX + padding * 2));
    const height = Math.max(1, Math.ceil(maxY - minY + padding * 2));

    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;

    const context = canvas.getContext("2d");
    if (!context) {
      return undefined;
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.scale(2, 2);
    context.translate(-minX + padding, -minY + padding);

    for (const stroke of sampledStrokes) {
      const [firstPoint, ...restPoints] = stroke.points;
      if (!firstPoint) {
        continue;
      }

      context.beginPath();
      context.strokeStyle = stroke.color;
      context.lineWidth = stroke.size;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.moveTo(firstPoint.x, firstPoint.y);
      for (const point of restPoints) {
        context.lineTo(point.x, point.y);
      }
      context.stroke();
    }

    const data = canvas.toDataURL("image/png").split(",")[1];
    return data || undefined;
  }

  function normalizeInputMode(raw: unknown): SubmissionMode {
    return raw === "draw" ? "draw" : "text";
  }

  function getSubmissionForFeedback(mode: SubmissionMode) {
    if (mode === "draw") {
      return "Student submission is attached as an image. Grade from the image only.";
    }

    return userSolution.trim();
  }

  function getInitialDraft() {
    return {
      problemId: problem.id,
      userSolution: problem.userSolution ?? "",
      userDrawing: parseStoredStrokes(problem.userDrawing),
      inputMode: normalizeInputMode(problem.lastInputMode),
    };
  }

  const initialDraft = getInitialDraft();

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
  const hasTypedSubmission = $derived(userSolution.trim().length > 0);
  const hasDrawingSubmission = $derived(drawingStrokes.length > 0);
  const canCheckAnswer = $derived(
    Boolean(
      !isChecking &&
      problem.agentSolution &&
      (inputMode === "text" ? hasTypedSubmission : hasDrawingSubmission),
    ),
  );

  $effect(() => {
    if (problem.id === activeProblemId) {
      return;
    }

    activeProblemId = problem.id;
    userSolution = problem.userSolution ?? "";
    drawingStrokes = parseStoredStrokes(problem.userDrawing);
    lastDrawingFingerprint = drawingFingerprint(drawingStrokes);
    inputMode = normalizeInputMode(problem.lastInputMode);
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

  $effect(() => {
    if (activeProblemId !== problem.id) {
      return;
    }

    if (inputMode === normalizeInputMode(problem.lastInputMode)) {
      return;
    }

    const saveTimeout = setTimeout(() => {
      void updateProblemInputMode({
        id: problem.id,
        inputMode,
      });
    }, 150);

    return () => clearTimeout(saveTimeout);
  });

  $effect(() => {
    if (activeProblemId !== problem.id) {
      return;
    }

    const persistedDrawing = parseStoredStrokes(problem.userDrawing);
    if (
      drawingFingerprint(drawingStrokes) ===
      drawingFingerprint(persistedDrawing)
    ) {
      return;
    }

    const saveTimeout = setTimeout(() => {
      void updateProblemUserDrawing({
        id: problem.id,
        userDrawing: toPersistedStrokes(drawingStrokes),
      });
    }, 350);

    return () => clearTimeout(saveTimeout);
  });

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
    const submission = getSubmissionForFeedback(inputMode);
    if (!submission || !problem.agentSolution || isChecking) {
      return;
    }

    isChecking = true;
    const drawingImageData =
      inputMode === "draw" ? getDrawingImageBase64(drawingStrokes) : undefined;
    if (inputMode === "draw" && !drawingImageData) {
      isChecking = false;
      return;
    }

    try {
      const result = await runRemoteAction({
        action: () =>
          checkAnswer({
            statement: problem.statement,
            agentSolution: problem.agentSolution!,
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
