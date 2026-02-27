<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import {
    SUBMISSION_MODE,
    type SubmissionMode,
  } from "$lib/features/problems/submission-mode";
  import { getDrawingImageBase64 } from "./drawing";
  import {
    useProblemDraft,
    type ProblemDraftSaveHandlers,
  } from "./use-problem-draft.svelte";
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

  import {
    SUBMISSION_MODE,
    type SubmissionMode,
  } from "$lib/features/problems/submission-mode";
  import type { Stroke } from "./drawing";
  import { normalizeSubmissionMode } from "./problem-submission.svelte";
  import { drawingFingerprint, parseStoredStrokes } from "./drawing";

  const DEFAULT_TEXT_SAVE_DEBOUNCE_MS = 350;
  const DEFAULT_DRAWING_SAVE_DEBOUNCE_MS = 350;
  const DEFAULT_INPUT_MODE_SAVE_DEBOUNCE_MS = 150;

  type ProblemDraftSource = {
    id: string;
    userSolution: string | null;
    userDrawing: unknown;
    lastInputMode: unknown;
  };

  export type SaveUserSolutionInput = {
    id: string;
    userSolution: string;
  };

  export type SaveUserDrawingInput = {
    id: string;
    drawingStrokes: Stroke[];
  };

  export type SaveInputModeInput = {
    id: string;
    inputMode: SubmissionMode;
  };

  export type ProblemDraftSaveHandlers = {
    onSaveUserSolution: (input: SaveUserSolutionInput) => void | Promise<void>;
    onSaveUserDrawing: (input: SaveUserDrawingInput) => void | Promise<void>;
    onSaveInputMode: (input: SaveInputModeInput) => void | Promise<void>;
  };

  type UseProblemDraftOptions = {
    textSaveDebounceMs?: number;
    drawingSaveDebounceMs?: number;
    inputModeSaveDebounceMs?: number;
  };

  type ProblemDraftState = {
    userSolution: string;
    drawingStrokes: Stroke[];
    inputMode: SubmissionMode;
  };

  export function useProblemDraft({
    source,
    onSaveUserSolution,
    onSaveUserDrawing,
    onSaveInputMode,
    textSaveDebounceMs = DEFAULT_TEXT_SAVE_DEBOUNCE_MS,
    drawingSaveDebounceMs = DEFAULT_DRAWING_SAVE_DEBOUNCE_MS,
    inputModeSaveDebounceMs = DEFAULT_INPUT_MODE_SAVE_DEBOUNCE_MS,
  }: {
    source: () => ProblemDraftSource;
  } & ProblemDraftSaveHandlers &
    UseProblemDraftOptions) {
    const initialSource = source();
    const draft = $state<ProblemDraftState>({
      userSolution: initialSource.userSolution ?? "",
      drawingStrokes: parseStoredStrokes(initialSource.userDrawing),
      inputMode: normalizeSubmissionMode(initialSource.lastInputMode),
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
      normalizeSubmissionMode(source().lastInputMode),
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

    $effect(() => {
      const currentSource = source();
      if (currentSource.id === activeProblemId) {
        return;
      }

      activeProblemId = currentSource.id;
      draft.userSolution = currentSource.userSolution ?? "";
      draft.drawingStrokes = parseStoredStrokes(currentSource.userDrawing);
      draft.inputMode = normalizeSubmissionMode(currentSource.lastInputMode);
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
    };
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
    Boolean(!isChecking && hasAgentSolution && draftModel.hasSubmissionContent),
  );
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

  export type { SubmissionMode } from "$lib/features/problems/submission-mode";

  export type FeedbackVerdict = "correct" | "incorrect" | "partially_correct";

  export type Feedback = {
    isCorrect: boolean;
    verdict: FeedbackVerdict;
    details: string;
    confidence?: "high" | "medium" | "low";
  };

  export const FEEDBACK_TONE_BY_VERDICT: Record<FeedbackVerdict, string> = {
    correct: "bg-muted text-foreground",
    partially_correct: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    incorrect: "bg-destructive/10 text-destructive",
  };

  export const FEEDBACK_HEADING_BY_VERDICT: Record<FeedbackVerdict, string> = {
    correct: "Correct",
    partially_correct: "Partially correct",
    incorrect: "Incorrect",
  };

  const DRAW_SUBMISSION_PLACEHOLDER =
    "Student submission is attached as an image. Grade from the image only.";

  export function normalizeSubmissionMode(raw: unknown): SubmissionMode {
    return raw === SUBMISSION_MODE.DRAW
      ? SUBMISSION_MODE.DRAW
      : SUBMISSION_MODE.TEXT;
  }

  export function getSubmissionForFeedback(
    mode: SubmissionMode,
    userSolution: string,
  ): string {
    if (mode === SUBMISSION_MODE.DRAW) {
      return DRAW_SUBMISSION_PLACEHOLDER;
    }

    return userSolution.trim();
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
