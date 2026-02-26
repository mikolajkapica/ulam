<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import {
    FEEDBACK_HEADING_BY_VERDICT,
    FEEDBACK_TONE_BY_VERDICT,
  } from "$lib/features/problems/feedback";
  import {
    getDrawingImageBase64,
  } from "$lib/features/problems/drawing";
  import { getSubmissionForFeedback } from "$lib/features/problems/submission";
  import type { Feedback, SubmissionMode } from "$lib/features/problems/types";
  import {
    useProblemDraft,
    type ProblemDraftSaveHandlers,
  } from "$lib/features/problems/use-problem-draft.svelte";
  import { renderMarkdown } from "$lib/utils";
  import ProblemInput from "./problem-input.svelte";

  const DEFAULT_DRAWING_BOARD_HEIGHT = 500;
  const MIN_DRAWING_BOARD_HEIGHT = 360;
  const MAX_DRAWING_BOARD_HEIGHT = 900;
  const DRAWING_BOARD_HEIGHT_SAVE_DEBOUNCE_MS = 150;

  let {
    problemId,
    statement,
    agentSolution,
    persistedUserSolution,
    persistedUserDrawing,
    persistedInputMode,
    persistedDrawingBoardHeight,
    onSaveUserSolution,
    onSaveUserDrawing,
    onSaveInputMode,
    onSaveDrawingBoardHeight,
    onCheckAnswer,
  }: {
    problemId: string;
    statement: string;
    agentSolution: string | null;
    persistedUserSolution: string | null;
    persistedUserDrawing: unknown;
    persistedInputMode: unknown;
    persistedDrawingBoardHeight: number | null;
    onSaveUserSolution: ProblemDraftSaveHandlers["onSaveUserSolution"];
    onSaveUserDrawing: ProblemDraftSaveHandlers["onSaveUserDrawing"];
    onSaveInputMode: ProblemDraftSaveHandlers["onSaveInputMode"];
    onSaveDrawingBoardHeight: (input: {
      id: string;
      drawingBoardHeight: number;
    }) => void | Promise<void>;
    onCheckAnswer: (payload: {
      statement: string;
      agentSolution: string;
      userSolution: string;
      submissionMode: SubmissionMode;
      drawingImageData?: string;
    }) => Promise<Feedback | null>;
  } = $props();

  function normalizeDrawingBoardHeight(raw: number | null | undefined) {
    if (!Number.isFinite(raw)) {
      return DEFAULT_DRAWING_BOARD_HEIGHT;
    }

    return Math.max(
      MIN_DRAWING_BOARD_HEIGHT,
      Math.min(MAX_DRAWING_BOARD_HEIGHT, Math.round(raw as number)),
    );
  }

  const draftModel = useProblemDraft({
    source: () => ({
      id: problemId,
      userSolution: persistedUserSolution,
      userDrawing: persistedUserDrawing,
      lastInputMode: persistedInputMode,
    }),
    onSaveUserSolution: (input) => onSaveUserSolution(input),
    onSaveUserDrawing: (input) => onSaveUserDrawing(input),
    onSaveInputMode: (input) => onSaveInputMode(input),
  });

  let isChecking = $state(false);
  let feedback = $state<Feedback | null>(null);
  let lastSubmissionFingerprint = $state("");

  const hasAgentSolution = $derived(Boolean(agentSolution));
  const canCheckAnswer = $derived(
    Boolean(
      !isChecking && hasAgentSolution && draftModel.hasSubmissionContent,
    ),
  );
  const renderedFeedbackDetails = $derived(
    feedback ? renderMarkdown(feedback.details) : "",
  );
  const normalizedPersistedDrawingBoardHeight = $derived(
    normalizeDrawingBoardHeight(persistedDrawingBoardHeight),
  );

  function getInitialDrawingBoardHeight() {
    return normalizeDrawingBoardHeight(persistedDrawingBoardHeight);
  }

  let drawingBoardHeight = $state(getInitialDrawingBoardHeight());

  $effect(() => {
    drawingBoardHeight = normalizeDrawingBoardHeight(persistedDrawingBoardHeight);
  });

  $effect(() => {
    if (drawingBoardHeight === normalizedPersistedDrawingBoardHeight) {
      return;
    }

    const id = problemId;
    const drawingBoardHeightToSave = drawingBoardHeight;
    const saveTimeout = setTimeout(() => {
      void onSaveDrawingBoardHeight({
        id,
        drawingBoardHeight: drawingBoardHeightToSave,
      });
    }, DRAWING_BOARD_HEIGHT_SAVE_DEBOUNCE_MS);

    return () => clearTimeout(saveTimeout);
  });

  $effect(() => {
    const currentFingerprint = `${problemId}:${draftModel.submissionFingerprint}`;
    if (currentFingerprint === lastSubmissionFingerprint) {
      return;
    }

    lastSubmissionFingerprint = currentFingerprint;
    feedback = null;
  });

  async function handleCheckAnswer() {
    const currentAgentSolution = agentSolution;
    const submission = getSubmissionForFeedback(
      draftModel.draft.inputMode,
      draftModel.draft.userSolution,
    );
    if (!submission || !currentAgentSolution || isChecking) {
      return;
    }

    isChecking = true;
    let drawingImageData: string | undefined;
    if (draftModel.draft.inputMode === "draw") {
      drawingImageData = getDrawingImageBase64(draftModel.draft.drawingStrokes);
      if (!drawingImageData) {
        isChecking = false;
        return;
      }
    }

    try {
      const result = await onCheckAnswer({
        statement,
        agentSolution: currentAgentSolution,
        userSolution: submission,
        submissionMode: draftModel.draft.inputMode,
        drawingImageData,
      });

      if (result) {
        feedback = result;
      }
    } finally {
      isChecking = false;
    }
  }
</script>

<section class="space-y-3">
  <ProblemInput
    bind:inputMode={draftModel.draft.inputMode}
    bind:userSolution={draftModel.draft.userSolution}
    bind:drawingStrokes={draftModel.draft.drawingStrokes}
    bind:inputHeight={drawingBoardHeight}
  />

  <div class="flex items-center gap-3">
    <Button
      variant="secondary"
      onclick={handleCheckAnswer}
      disabled={!canCheckAnswer}
      class="h-10 rounded-lg bg-muted px-5 text-foreground shadow-none hover:bg-muted/80 disabled:bg-muted/60 disabled:text-muted-foreground"
    >
      {isChecking ? "Checking..." : "Get feedback"}
    </Button>
    {#if !hasAgentSolution}
      <p class="text-xs text-muted-foreground">
        Feedback will be available once the model solution is ready.
      </p>
    {/if}
  </div>
</section>

{#if feedback}
  <section class={`rounded-md p-4 ${FEEDBACK_TONE_BY_VERDICT[feedback.verdict]}`}>
    <h3 class="font-semibold mb-2">
      {FEEDBACK_HEADING_BY_VERDICT[feedback.verdict]}
    </h3>
    <div class="prose prose-sm max-w-none dark:prose-invert">
      {@html renderedFeedbackDetails}
    </div>
  </section>
{/if}



