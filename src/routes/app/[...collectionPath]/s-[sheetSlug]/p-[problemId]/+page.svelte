<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import TextareaWithLineNumbers from "$lib/components/TextareaWithLineNumbers.svelte";
  import ClientOnly from "$lib/components/ClientOnly.svelte";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "$lib/components/ui/tabs";
  import * as Select from "$lib/components/ui/select";
  import * as Accordion from "$lib/components/ui/accordion";
  import { cn, renderMarkdownWithKatex } from "$lib/utils";
  import { page } from "$app/state";
  import {
    checkAnswer,
    getProblemByPath,
    retryProblemSolving,
    updateProblemDrawingBoardHeight,
    updateProblemUserDrawing,
    updateProblemUserSolution,
  } from "@/problems/api.remote";
  import AnimatedEllipsis from "@/components/AnimatedEllipsis.svelte";
  import HandwritingInput from "@/components/HandwritingInput/HandwritingInput.svelte";
  import { GripHorizontal } from "@lucide/svelte";
  import { usePollingRefresh } from "@/utils/polling.svelte";
  import type { Stroke } from "@/components/HandwritingInput/types";

  const collectionPath = page.params.collectionPath ?? "";
  const sheetSlug = page.params.sheetSlug;
  if (!sheetSlug) {
    throw new Error("Missing sheetSlug, or problemId in URL parameters");
  }
  const problemId = $derived.by(() => {
    const id = page.params.problemId;
    if (!id) {
      throw new Error("Missing problemId in URL parameters");
    }
    return id;
  });

  // TODO have problems in a store
  const problem = $derived(
    await getProblemByPath({ collectionPath, sheetSlug, problemId }),
  );
  const MIN_CONTAINER_HEIGHT = 200;
  const DEFAULT_CONTAINER_HEIGHT = 500;

  usePollingRefresh({
    shouldPoll: () =>
      problem.state === "pending" || problem.state === "solving",
    refresh: () =>
      getProblemByPath({ collectionPath, sheetSlug, problemId }).refresh(),
  });

  let isRetrying = $state(false);
  let isChecking = $state(false);
  let userSolution = $state("");
  let drawingStrokes = $state<Stroke[]>([]);
  let inputTab = $state("text");
  let inputLanguage = $state("text");
  let feedback = $state<{
    isCorrect: boolean;
    verdict: string;
    details: string;
  } | null>(null);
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
  const canCheckAnswer = $derived(
    Boolean(
      !isChecking &&
        problem.agentSolution &&
        (userSolution.trim().length > 0 || drawingStrokes.length > 0),
    ),
  );
  const persistedContainerHeight = $derived(
    Math.max(
      MIN_CONTAINER_HEIGHT,
      Math.round(problem.drawingBoardHeight ?? DEFAULT_CONTAINER_HEIGHT),
    ),
  );

  const textDraftStorageKey = $derived(`problem-draft:text:${problem.id}`);
  const drawDraftStorageKey = $derived(`problem-draft:draw:${problem.id}`);
  let hydratedProblemId = $state<string | null>(null);
  let lastDrawingFingerprint = $state("");

  // Resizable container logic
  let containerHeight = $state(DEFAULT_CONTAINER_HEIGHT);
  let isResizing = $state(false);

  function handleResizeStart(e: PointerEvent) {
    const target = e.currentTarget as Element;
    isResizing = true;
    target.setPointerCapture(e.pointerId);
  }

  function handleResizeMove(e: PointerEvent) {
    if (!isResizing) return;
    containerHeight = Math.max(MIN_CONTAINER_HEIGHT, containerHeight + e.movementY);
  }

  function handleResizeEnd(e: PointerEvent) {
    if (!isResizing) return;
    const target = e.currentTarget as Element;
    isResizing = false;
    if (target.hasPointerCapture(e.pointerId)) {
      target.releasePointerCapture(e.pointerId);
    }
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

  function parseStoredStrokes(raw: unknown): Stroke[] {
    if (raw === null || raw === undefined) {
      return [];
    }

    try {
      const parsed: unknown =
        typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed
        .filter((stroke): stroke is Stroke => {
          if (!stroke || typeof stroke !== "object") {
            return false;
          }

          const candidate = stroke as Partial<Stroke>;
          return Array.isArray(candidate.points) &&
            typeof candidate.id === "string" &&
            typeof candidate.color === "string" &&
            typeof candidate.size === "number" &&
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
            });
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
          pathData: undefined,
        }));
    } catch {
      return [];
    }
  }

  function getRequiredContainerHeight(strokes: Stroke[]) {
    let maxY = 0;

    for (const stroke of strokes) {
      if (typeof stroke.maxY === "number") {
        maxY = Math.max(maxY, stroke.maxY);
        continue;
      }

      for (const point of stroke.points) {
        maxY = Math.max(maxY, point.y);
      }
    }

    // Includes drawing-area padding and fixed panel chrome (tabs/toolbar/handle).
    return Math.max(DEFAULT_CONTAINER_HEIGHT, Math.ceil(maxY + 140));
  }

  function sampleStrokePoints(stroke: Stroke) {
    const step = Math.max(1, Math.ceil(stroke.points.length / 80));
    return stroke.points.filter(
      (_point, index) =>
        index % step === 0 || index === stroke.points.length - 1,
    );
  }

  function getDrawingImageBase64(strokes: Stroke[]) {
    if (strokes.length === 0) {
      return undefined;
    }

    const sampledStrokes = strokes
      .map((stroke) => ({
        ...stroke,
        points: sampleStrokePoints(stroke),
      }))
      .filter((stroke) => stroke.points.length > 0);

    if (sampledStrokes.length === 0) {
      return undefined;
    }

    const allPoints = sampledStrokes.flatMap((stroke) => stroke.points);
    const minX = Math.min(...allPoints.map((p) => p.x));
    const minY = Math.min(...allPoints.map((p) => p.y));
    const maxX = Math.max(...allPoints.map((p) => p.x));
    const maxY = Math.max(...allPoints.map((p) => p.y));
    const padding = 12;
    const width = Math.max(1, Math.ceil(maxX - minX + padding * 2));
    const height = Math.max(1, Math.ceil(maxY - minY + padding * 2));
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(width * scale));
    canvas.height = Math.max(1, Math.ceil(height * scale));

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return undefined;
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.translate(-minX + padding, -minY + padding);

    for (const stroke of sampledStrokes) {
      if (stroke.points.length === 0) {
        continue;
      }

      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      ctx.stroke();
    }

    const dataUrl = canvas.toDataURL("image/png");
    const base64 = dataUrl.split(",")[1];
    return base64 || undefined;
  }

  function getSubmissionForFeedback() {
    const typedSolution = userSolution.trim();
    if (typedSolution.length > 0) {
      return typedSolution;
    }

    if (drawingStrokes.length === 0) {
      return "";
    }

    const compactDrawing = drawingStrokes.map((stroke) => ({
      color: stroke.color,
      size: stroke.size,
      points: sampleStrokePoints(stroke),
    }));

    return [
      "The student submitted the solution as a drawing.",
      "Use the attached drawing image as the primary source and this sampled JSON as supplemental data.",
      JSON.stringify(compactDrawing),
    ].join("\n\n");
  }

  function feedbackClassName(verdict: string) {
    if (verdict === "correct") {
      return "bg-muted";
    }

    if (verdict === "partially_correct") {
      return "bg-amber-500/10 text-amber-700 dark:text-amber-300";
    }

    return "bg-destructive/10 text-destructive";
  }

  function feedbackHeading(verdict: string) {
    if (verdict === "correct") {
      return "Correct!";
    }

    if (verdict === "partially_correct") {
      return "Partially Correct";
    }

    return "Incorrect";
  }

  function formatVerdict(verdict: string) {
    return verdict.replace(/_/g, " ");
  }

  $effect(() => {
    if (typeof window === "undefined") {
      return;
    }

    if (hydratedProblemId === problem.id) {
      return;
    }

    hydratedProblemId = problem.id;
    const storedText = window.localStorage.getItem(textDraftStorageKey);
    userSolution = storedText ?? (problem.userSolution || "");

    const persistedDrawing = parseStoredStrokes(problem.userDrawing);
    const storedDrawingRaw = window.localStorage.getItem(drawDraftStorageKey);
    const hasLocalDrawingDraft = storedDrawingRaw !== null;
    const localDrawing = parseStoredStrokes(storedDrawingRaw);
    drawingStrokes = hasLocalDrawingDraft ? localDrawing : persistedDrawing;
    containerHeight = Math.max(
      persistedContainerHeight,
      getRequiredContainerHeight(drawingStrokes),
    );
    lastDrawingFingerprint = drawingFingerprint(drawingStrokes);
    feedback = null;
  });

  $effect(() => {
    if (typeof window === "undefined" || hydratedProblemId !== problem.id) {
      return;
    }

    window.localStorage.setItem(textDraftStorageKey, userSolution);
  });

  $effect(() => {
    if (typeof window === "undefined" || hydratedProblemId !== problem.id) {
      return;
    }

    window.localStorage.setItem(
      drawDraftStorageKey,
      drawingFingerprint(drawingStrokes),
    );
  });

  $effect(() => {
    if (hydratedProblemId !== problem.id) {
      return;
    }

    if (containerHeight === persistedContainerHeight) {
      return;
    }

    const saveTimeout = setTimeout(() => {
      void updateProblemDrawingBoardHeight({
        id: problem.id,
        drawingBoardHeight: containerHeight,
      });
    }, 350);

    return () => clearTimeout(saveTimeout);
  });

  $effect(() => {
    if (hydratedProblemId !== problem.id) {
      return;
    }

    const persistedSolution = problem.userSolution ?? "";
    if (userSolution === persistedSolution) {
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
    if (hydratedProblemId !== problem.id) {
      return;
    }

    const persistedDrawing = parseStoredStrokes(problem.userDrawing);
    if (drawingFingerprint(drawingStrokes) === drawingFingerprint(persistedDrawing)) {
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
    if (hydratedProblemId !== problem.id) {
      return;
    }

    const currentFingerprint = drawingFingerprint(drawingStrokes);
    if (currentFingerprint === lastDrawingFingerprint) {
      return;
    }

    lastDrawingFingerprint = currentFingerprint;
    feedback = null;
  });

  function handleTextInput(val: string) {
    userSolution = val;
    feedback = null;
  }

  async function handleCheckAnswer() {
    const submission = getSubmissionForFeedback();
    if (!submission || !problem.agentSolution || isChecking) {
      return;
    }

    isChecking = true;
    const drawingImageData =
      userSolution.trim().length === 0
        ? getDrawingImageBase64(drawingStrokes)
        : undefined;

    try {
      feedback = await checkAnswer({
        statement: problem.statement,
        agentSolution: problem.agentSolution,
        userSolution: submission,
        drawingImageData,
      });
    } finally {
      isChecking = false;
    }
  }

  async function handleRetry() {
    if (isRetrying) return;
    isRetrying = true;
    try {
      await retryProblemSolving({
        problemId: problem.id,
        statement: problem.statement,
      });
    } finally {
      isRetrying = false;
    }
  }

</script>

<ScrollArea class="h-full">
  <div class="py-2 space-y-8 w-full">
    <div class="max-w-3xl mx-auto">
      <div
        class="prose prose-base max-w-none dark:prose-invert [&>p]:my-5 text-foreground"
      >
        {@html renderedStatementHtml}
      </div>
    </div>

    <div
      class="border border-border rounded-lg overflow-hidden bg-background max-w-3xl mx-auto flex flex-col"
      style="height: {containerHeight}px"
    >
      <Tabs bind:value={inputTab} class="gap-0 flex-1 flex flex-col h-full">
        <div class="w-full bg-muted shrink-0 flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="text">Type</TabsTrigger>
            <TabsTrigger value="handwriting">Draw</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="text" class="m-0 p-0 flex-1 relative h-full">
          <TextareaWithLineNumbers
            bind:value={userSolution}
            language={inputLanguage}
            oninput={(e: Event & { currentTarget: HTMLTextAreaElement }) =>
              handleTextInput(e.currentTarget.value)}
            placeholder="Your solution..."
            class="h-full rounded-none border-0 focus-visible:ring-0 resize-none"
          />
          <div class="absolute bottom-2 right-2 z-10">
            <Select.Root
              type="single"
              value={inputLanguage}
              onValueChange={(v: string | undefined) =>
                (inputLanguage = v ?? "text")}
            >
              <Select.Trigger class="text-[12px] h-7! px-2 bg-background/80">
                {inputLanguage === "text"
                  ? "Txt"
                  : inputLanguage === "tex"
                    ? "TeX"
                    : "Typst"}
              </Select.Trigger>
              <Select.Content side="top">
                <Select.Item value="text" class="text-[12px] h-7!"
                  >Txt</Select.Item
                >
                <Select.Item value="tex" class="text-[12px] h-7!"
                  >TeX</Select.Item
                >
                <Select.Item value="typst" class="text-[12px] h-7!"
                  >Typst</Select.Item
                >
              </Select.Content>
            </Select.Root>
          </div>
        </TabsContent>

        <TabsContent
          value="handwriting"
          class="m-0 p-0 border-none shadow-none flex-1 relative h-full"
        >
          <div class="h-full w-full">
            <ClientOnly>
              <HandwritingInput bind:strokes={drawingStrokes} />
            </ClientOnly>
          </div>
        </TabsContent>
      </Tabs>

      <div
        role="button"
        tabindex="0"
        aria-label="Resize handle"
        class="h-4 w-full bg-muted border-t border-border flex items-center justify-center cursor-ns-resize hover:bg-muted/80 touch-none shrink-0"
        onpointerdown={handleResizeStart}
        onpointermove={handleResizeMove}
        onpointerup={handleResizeEnd}
        onpointercancel={handleResizeEnd}
      >
        <GripHorizontal class="w-4 h-4 text-muted-foreground" />
      </div>
    </div>

    <div class="max-w-3xl mx-auto space-y-8">
      <Button
        onclick={handleCheckAnswer}
        disabled={!canCheckAnswer}
      >
        {isChecking ? "Checking..." : "Get Feedback"}
      </Button>

      {#if problem.state === "pending"}
        <p class="text-sm text-muted-foreground">
          Waiting in solving queue<AnimatedEllipsis />
        </p>
      {:else if problem.state === "solving" || problem.state === "processing"}
        <p class="text-sm text-muted-foreground">
          Generating solution and hints<AnimatedEllipsis />
        </p>
      {:else if problem.state === "failed"}
        <div class="flex flex-col items-start">
          <p class="text-sm text-destructive">
            {problem.errorMessage}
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
        <div
          class={cn("p-4 rounded-md ", feedbackClassName(feedback.verdict))}
        >
          <h3 class="font-semibold mb-2">
            {feedbackHeading(feedback.verdict)}
          </h3>
          <p class="mb-2">{formatVerdict(feedback.verdict)}</p>
          {#if feedback.details}
            <pre class="whitespace-pre-wrap text-sm">{feedback.details}</pre>
          {/if}
        </div>
      {/if}

      <Accordion.Root type="multiple">
        {#each renderedHintSteps as step, index (step.key)}
          <Accordion.Item value={`step-${index}`}>
            <Accordion.Trigger>Hint Step {index + 1}</Accordion.Trigger>
            <Accordion.Content
              class="prose prose-sm max-w-none dark:prose-invert "
            >
              {@html step.html}
            </Accordion.Content>
          </Accordion.Item>
        {/each}
        <Accordion.Item value="solution">
          <Accordion.Trigger>Solution</Accordion.Trigger>
          <Accordion.Content
            class="prose prose-sm max-w-none dark:prose-invert leading-8"
          >
            {@html renderedSolutionHtml}
          </Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>
    </div>
  </div>
</ScrollArea>
