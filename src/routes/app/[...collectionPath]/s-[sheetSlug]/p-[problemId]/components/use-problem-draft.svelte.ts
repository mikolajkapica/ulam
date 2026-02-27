import {
  SUBMISSION_MODE,
} from "$lib/features/problems/submission-mode";
import type { Stroke } from "./stroke";
import { drawingFingerprint, parseStoredStrokes } from "./drawing";
import { normalizeSubmissionMode } from "./submission";
import type { SubmissionMode } from "./types";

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

    const currentDrawingFingerprint = drawingFingerprint(draft.drawingStrokes);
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


