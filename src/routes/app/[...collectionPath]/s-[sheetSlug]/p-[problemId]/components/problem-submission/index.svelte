<script lang="ts">
  import { beforeNavigate } from "$app/navigation";
  import { mathjax } from "$lib/mathjax";
  import { Button } from "$lib/components/ui/button";
  import * as Tooltip from "$lib/components/ui/tooltip";
  import {
    SUBMISSION_MODE,
    parseSubmissionMode,
    type ProblemState,
    type SubmissionMode,
  } from "$lib/domain";
  import { renderMarkdown } from "$lib/utils";
  import ProblemInput from "./problem-input.svelte";
  import {
    drawingFingerprint,
    getDrawingImageBase64,
    parseStoredStrokes,
    type Stroke,
  } from "./drawing-core";

  type FeedbackVerdict = "correct" | "incorrect" | "partially_correct";

  export type Feedback = {
    isCorrect: boolean;
    verdict: FeedbackVerdict;
    details: string;
    confidence?: "high" | "medium" | "low";
  };

  const FEEDBACK_TONE_BY_VERDICT: Record<FeedbackVerdict, string> = {
    correct: "bg-muted text-foreground",
    partially_correct: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    incorrect: "bg-destructive/10 text-destructive",
  };

  const FEEDBACK_HEADING_BY_VERDICT: Record<FeedbackVerdict, string> = {
    correct: "Correct",
    partially_correct: "Partially correct",
    incorrect: "Incorrect",
  };

  const DRAW_SUBMISSION_PLACEHOLDER =
    "Student submission is attached as an image. Grade from the image only.";

  function getSubmissionForFeedback(
    mode: SubmissionMode,
    userSolution: string,
  ): string {
    if (mode === SUBMISSION_MODE.DRAW) {
      return DRAW_SUBMISSION_PLACEHOLDER;
    }

    return userSolution.trim();
  }

  const DEFAULT_TEXT_SAVE_DEBOUNCE_MS = 350;
  const DEFAULT_DRAWING_SAVE_DEBOUNCE_MS = 1800;
  const DEFAULT_INPUT_MODE_SAVE_DEBOUNCE_MS = 150;

  type ProblemDraftSource = {
    id: string;
    userSolution: string | null;
    userDrawing: unknown;
    lastInputMode: unknown;
  };

  type SaveUserSolutionInput = {
    id: string;
    userSolution: string;
  };

  type SaveUserDrawingInput = {
    id: string;
    drawingStrokes: Stroke[];
  };

  type SaveInputModeInput = {
    id: string;
    inputMode: SubmissionMode;
  };

  type ProblemDraftSaveHandlers = {
    onSaveUserSolution: (input: SaveUserSolutionInput) => void | Promise<void>;
    onSaveUserDrawing: (input: SaveUserDrawingInput) => void | Promise<void>;
    onSaveInputMode: (input: SaveInputModeInput) => void | Promise<void>;
  };

  type UseProblemDraftOptions = {
    textSaveDebounceMs?: number;
    drawingSaveDebounceMs?: number;
    inputModeSaveDebounceMs?: number;
    isDrawingInteracting?: () => boolean;
  };

  type ProblemDraftState = {
    userSolution: string;
    drawingStrokes: Stroke[];
    inputMode: SubmissionMode;
  };

  function useProblemDraft({
    source,
    onSaveUserSolution,
    onSaveUserDrawing,
    onSaveInputMode,
    textSaveDebounceMs = DEFAULT_TEXT_SAVE_DEBOUNCE_MS,
    drawingSaveDebounceMs = DEFAULT_DRAWING_SAVE_DEBOUNCE_MS,
    inputModeSaveDebounceMs = DEFAULT_INPUT_MODE_SAVE_DEBOUNCE_MS,
    isDrawingInteracting = () => false,
  }: {
    source: () => ProblemDraftSource;
  } & ProblemDraftSaveHandlers &
    UseProblemDraftOptions) {
    const initialSource = source();
    const draft = $state<ProblemDraftState>({
      userSolution: initialSource.userSolution ?? "",
      drawingStrokes: parseStoredStrokes(initialSource.userDrawing),
      inputMode: parseSubmissionMode(initialSource.lastInputMode),
    });

    let activeProblemId = $state(initialSource.id);

    const persistedUserSolution = $derived(source().userSolution ?? "");
    const persistedDrawingStrokes = $derived(
      parseStoredStrokes(source().userDrawing),
    );
    const persistedDrawingFingerprint = $derived(
      drawingFingerprint(persistedDrawingStrokes),
    );
    const persistedInputMode = $derived(
      parseSubmissionMode(source().lastInputMode),
    );
    const isActiveProblem = $derived(activeProblemId === source().id);

    const submissionFingerprint = $derived.by(() => {
      if (draft.inputMode === SUBMISSION_MODE.DRAW) {
        return `${SUBMISSION_MODE.DRAW}:${drawingFingerprint(draft.drawingStrokes)}`;
      }

      return `${SUBMISSION_MODE.TEXT}:${draft.userSolution.trim()}`;
    });

    const hasSubmissionContent = $derived.by(() => {
      if (draft.inputMode === SUBMISSION_MODE.DRAW) {
        return draft.drawingStrokes.length > 0;
      }

      return draft.userSolution.trim().length > 0;
    });

    function flushDraft(problemIdToSave: string) {
      void onSaveUserSolution({
        id: problemIdToSave,
        userSolution: draft.userSolution,
      });
      void onSaveUserDrawing({
        id: problemIdToSave,
        drawingStrokes: draft.drawingStrokes,
      });
      void onSaveInputMode({
        id: problemIdToSave,
        inputMode: draft.inputMode,
      });
    }

    $effect(() => {
      const currentSource = source();
      if (currentSource.id === activeProblemId) {
        return;
      }

      flushDraft(activeProblemId);
      activeProblemId = currentSource.id;
      draft.userSolution = currentSource.userSolution ?? "";
      draft.drawingStrokes = parseStoredStrokes(currentSource.userDrawing);
      draft.inputMode = parseSubmissionMode(currentSource.lastInputMode);
    });

    $effect(() => {
      return () => {
        flushDraft(activeProblemId);
      };
    });

    $effect(() => {
      if (!isActiveProblem) {
        return;
      }

      if (draft.userSolution === persistedUserSolution) {
        return;
      }

      const problemId = activeProblemId;
      const userSolution = draft.userSolution;
      const saveTimeout = setTimeout(() => {
        void onSaveUserSolution({ id: problemId, userSolution });
      }, textSaveDebounceMs);

      return () => clearTimeout(saveTimeout);
    });

    $effect(() => {
      if (!isActiveProblem) {
        return;
      }

      const currentDrawingFingerprint = drawingFingerprint(
        draft.drawingStrokes,
      );
      if (currentDrawingFingerprint === persistedDrawingFingerprint) {
        return;
      }

      if (
        draft.inputMode === SUBMISSION_MODE.DRAW &&
        isDrawingInteracting()
      ) {
        return;
      }

      const problemId = activeProblemId;
      const drawingStrokes = draft.drawingStrokes;
      const saveTimeout = setTimeout(() => {
        void onSaveUserDrawing({ id: problemId, drawingStrokes });
      }, drawingSaveDebounceMs);

      return () => clearTimeout(saveTimeout);
    });

    $effect(() => {
      if (!isActiveProblem) {
        return;
      }

      if (draft.inputMode === persistedInputMode) {
        return;
      }

      const problemId = activeProblemId;
      const inputMode = draft.inputMode;
      const saveTimeout = setTimeout(() => {
        void onSaveInputMode({ id: problemId, inputMode });
      }, inputModeSaveDebounceMs);

      return () => clearTimeout(saveTimeout);
    });

    return {
      draft,
      get submissionFingerprint() {
        return submissionFingerprint;
      },
      get hasSubmissionContent() {
        return hasSubmissionContent;
      },
      flush() {
        flushDraft(activeProblemId);
      },
    };
  }

  const DEFAULT_DRAWING_BOARD_HEIGHT = 500;
  const MIN_DRAWING_BOARD_HEIGHT = 360;
  const MAX_DRAWING_BOARD_HEIGHT = 900;
  const DRAWING_BOARD_HEIGHT_SAVE_DEBOUNCE_MS = 150;

  let {
    problemId,
    problemState: _problemState,
    statement,
    agentSolution,
    persistedUserSolution,
    persistedUserDrawing,
    persistedInputMode,
    persistedDrawingBoardHeight,
    showSolutionLoadingPlaceholder = true,
    onSaveUserSolution,
    onSaveUserDrawing,
    onSaveInputMode,
    onSaveDrawingBoardHeight,
    onCheckAnswer,
  }: {
    problemId: string;
    problemState: ProblemState;
    statement: string;
    agentSolution: string | null;
    persistedUserSolution: string | null;
    persistedUserDrawing: unknown;
    persistedInputMode: unknown;
    persistedDrawingBoardHeight: number | null;
    showSolutionLoadingPlaceholder?: boolean;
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

  let isDrawingInteracting = $state(false);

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
    onSaveUserSolution: (
      input: Parameters<ProblemDraftSaveHandlers["onSaveUserSolution"]>[0],
    ) => onSaveUserSolution(input),
    onSaveUserDrawing: (
      input: Parameters<ProblemDraftSaveHandlers["onSaveUserDrawing"]>[0],
    ) => onSaveUserDrawing(input),
    onSaveInputMode: (
      input: Parameters<ProblemDraftSaveHandlers["onSaveInputMode"]>[0],
    ) => onSaveInputMode(input),
    isDrawingInteracting: () => isDrawingInteracting,
  });

  beforeNavigate(() => {
    draftModel.flush();
  });

  let isChecking = $state(false);
  let feedback = $state<Feedback | null>(null);
  let lastSubmissionFingerprint = $state("");

  const hasAgentSolution = $derived(Boolean(agentSolution));
  const canCheckAnswer = $derived(
    Boolean(!isChecking && hasAgentSolution && draftModel.hasSubmissionContent),
  );
  const feedbackDisabledReason = $derived.by(() => {
    if (isChecking) {
      return null;
    }

    if (!hasAgentSolution) {
      return "Feedback is available after the model solution is ready.";
    }

    if (!draftModel.hasSubmissionContent) {
      return "Add your answer first to get feedback.";
    }

    return null;
  });
  const renderedFeedbackDetails = $derived(
    feedback ? renderMarkdown(feedback.details) : "",
  );
  const normalizedPersistedDrawingBoardHeight = $derived(
    normalizeDrawingBoardHeight(persistedDrawingBoardHeight),
  );
  let drawingBoardHeight = $derived(normalizedPersistedDrawingBoardHeight);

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
    if (draftModel.draft.inputMode === SUBMISSION_MODE.DRAW) {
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
    bind:isDrawingInteracting
  />

  <div class="flex items-center gap-3">
    <Tooltip.Provider>
      <Tooltip.Root delayDuration={80}>
        <Tooltip.Trigger>
          <span class="inline-flex">
            <Button
              variant="secondary"
              onclick={handleCheckAnswer}
              disabled={!canCheckAnswer}
              class="h-10 rounded-lg bg-muted px-5 text-foreground shadow-none hover:bg-muted/80 disabled:bg-muted/60 disabled:text-muted-foreground"
            >
              {isChecking ? "Checking..." : "Get feedback"}
            </Button>
          </span>
        </Tooltip.Trigger>
        {#if feedbackDisabledReason}
          <Tooltip.Content sideOffset={8}>
            {feedbackDisabledReason}
          </Tooltip.Content>
        {/if}
      </Tooltip.Root>
    </Tooltip.Provider>
  </div>
</section>

{#if showSolutionLoadingPlaceholder && !hasAgentSolution}
  <section class="border-t border-border pb-4" aria-hidden="true">
    <div class="border-b border-border">
      <div class="flex items-center justify-between gap-3 py-4">
        <div class="h-5 w-44 animate-pulse rounded bg-muted"></div>
        <div class="h-4 w-4 animate-pulse rounded bg-muted"></div>
      </div>
      <div class="space-y-2 pb-4">
        <div class="h-3.5 w-full animate-pulse rounded bg-muted"></div>
        <div class="h-3.5 w-11/12 animate-pulse rounded bg-muted"></div>
        <div class="h-3.5 w-10/12 animate-pulse rounded bg-muted"></div>
      </div>
    </div>
  </section>
{/if}

{#if feedback}
  <section
    class={`rounded-md p-4 ${FEEDBACK_TONE_BY_VERDICT[feedback.verdict]}`}
  >
    <h3 class="font-semibold mb-2">
      {FEEDBACK_HEADING_BY_VERDICT[feedback.verdict]}
    </h3>
    <div
      use:mathjax={renderedFeedbackDetails}
      class="prose-markdown prose-sm max-w-none"
    ></div>
  </section>
{/if}
