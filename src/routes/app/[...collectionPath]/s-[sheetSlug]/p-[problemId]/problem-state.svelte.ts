import { runRemoteAction, renderMarkdown } from "$lib/utils";
import {
  checkAnswer,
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
  getSubmissionForFeedback,
  normalizeSubmissionMode,
} from "$lib/problems/submission";
import { usePollingRefresh } from "$lib/utils/polling.svelte";
import type { Feedback, SubmissionMode } from "$lib/problems/types";
import type { Stroke } from "$lib/components/HandwritingInput/types";
import type { Problem } from "$lib/server/db/schema";

const TEXT_SAVE_DEBOUNCE_MS = 350;
const DRAWING_SAVE_DEBOUNCE_MS = 350;
const INPUT_MODE_SAVE_DEBOUNCE_MS = 150;

export class ProblemState {
  #getProblem: () => Problem;
  #textSaveTimeout: ReturnType<typeof setTimeout> | null = null;
  #inputModeSaveTimeout: ReturnType<typeof setTimeout> | null = null;
  #drawingSaveTimeout: ReturnType<typeof setTimeout> | null = null;
  #userSolution = $state("");
  #drawingStrokes = $state.raw<Stroke[]>([]);
  #inputMode = $state<SubmissionMode>("text");
  #lastDrawingFingerprint = "";
  #persistedDrawingFingerprint = "";

  activeProblemId = $state("");
  isChecking = $state(false);
  isRetrying = $state(false);
  feedback = $state<Feedback | null>(null);

  constructor(getProblem: () => Problem, refreshProblem: () => void) {
    this.#getProblem = getProblem;
    const problem = this.problem;
    if (problem.id) {
      this.activeProblemId = problem.id;
      this.#userSolution = problem.userSolution ?? "";
      this.#drawingStrokes = parseStoredStrokes(problem.userDrawing);
      this.#lastDrawingFingerprint = drawingFingerprint(this.#drawingStrokes);
      this.#persistedDrawingFingerprint = this.#lastDrawingFingerprint;
      this.#inputMode = normalizeSubmissionMode(problem.lastInputMode);
    }

    usePollingRefresh({
      shouldPoll: () => this.isProblemPending || this.isProblemGenerating,
      refresh: refreshProblem,
    });

    $effect(() => this.#syncProblemChange());
    $effect(() => () => this.#clearPendingSaves());
  }

  // --- Getters (Act as $derived in Svelte 5 classes) ---

  get problem() {
    return this.#getProblem() || {};
  }

  get isProblemPending() {
    return this.problem.state === "pending";
  }
  get isProblemGenerating() {
    return (
      this.problem.state === "solving" || this.problem.state === "processing"
    );
  }
  get isProblemFailed() {
    return this.problem.state === "failed";
  }

  get renderedStatementHtml() {
    return renderMarkdown(this.problem.statement || "");
  }
  get renderedHintSteps() {
    return (this.problem.hintSteps ?? []).map((step: string) => ({
      key: step,
      html: renderMarkdown(step),
    }));
  }
  get renderedSolutionHtml() {
    return renderMarkdown(this.problem.agentSolution ?? "");
  }
  get renderedFeedbackDetails() {
    return this.feedback ? renderMarkdown(this.feedback.details) : "";
  }

  get hasAgentSolution() {
    return Boolean(this.problem.agentSolution);
  }
  get shouldShowHintsSection() {
    return this.renderedHintSteps.length > 0 || this.hasAgentSolution;
  }

  get canCheckAnswer() {
    return Boolean(
      !this.isChecking &&
      this.hasAgentSolution &&
      (this.#inputMode === "text"
        ? this.#userSolution.trim().length > 0
        : this.#drawingStrokes.length > 0),
    );
  }

  get userSolution() {
    return this.#userSolution;
  }

  set userSolution(value: string) {
    if (value === this.#userSolution) return;
    this.#userSolution = value;

    const problem = this.problem;
    if (problem.id !== this.activeProblemId) return;
    const persistedUserSolution = problem.userSolution ?? "";

    if (value === persistedUserSolution) {
      if (this.#textSaveTimeout) {
        clearTimeout(this.#textSaveTimeout);
        this.#textSaveTimeout = null;
      }
      return;
    }

    if (this.#textSaveTimeout) clearTimeout(this.#textSaveTimeout);
    const problemId = problem.id;
    this.#textSaveTimeout = setTimeout(() => {
      if (problemId !== this.activeProblemId) {
        this.#textSaveTimeout = null;
        return;
      }
      void updateProblemUserSolution({
        id: problemId,
        userSolution: this.#userSolution,
      });
      this.#textSaveTimeout = null;
    }, TEXT_SAVE_DEBOUNCE_MS);
  }

  get inputMode() {
    return this.#inputMode;
  }

  set inputMode(value: SubmissionMode) {
    if (value === this.#inputMode) return;
    this.#inputMode = value;

    const problem = this.problem;
    if (problem.id !== this.activeProblemId) return;
    const persistedInputMode = normalizeSubmissionMode(problem.lastInputMode);

    if (value === persistedInputMode) {
      if (this.#inputModeSaveTimeout) {
        clearTimeout(this.#inputModeSaveTimeout);
        this.#inputModeSaveTimeout = null;
      }
      return;
    }

    if (this.#inputModeSaveTimeout) clearTimeout(this.#inputModeSaveTimeout);
    const problemId = problem.id;
    this.#inputModeSaveTimeout = setTimeout(() => {
      if (problemId !== this.activeProblemId) {
        this.#inputModeSaveTimeout = null;
        return;
      }
      void updateProblemInputMode({
        id: problemId,
        inputMode: this.#inputMode,
      });
      this.#inputModeSaveTimeout = null;
    }, INPUT_MODE_SAVE_DEBOUNCE_MS);
  }

  get drawingStrokes() {
    return this.#drawingStrokes;
  }

  set drawingStrokes(strokes: Stroke[]) {
    if (strokes === this.#drawingStrokes) return;
    this.#drawingStrokes = strokes;

    const currentFingerprint = drawingFingerprint(strokes);
    if (currentFingerprint !== this.#lastDrawingFingerprint) {
      this.#lastDrawingFingerprint = currentFingerprint;
      this.feedback = null;
    }

    const problem = this.problem;
    if (problem.id !== this.activeProblemId) return;

    if (currentFingerprint === this.#persistedDrawingFingerprint) {
      if (this.#drawingSaveTimeout) {
        clearTimeout(this.#drawingSaveTimeout);
        this.#drawingSaveTimeout = null;
      }
      return;
    }

    if (this.#drawingSaveTimeout) clearTimeout(this.#drawingSaveTimeout);
    const problemId = problem.id;
    this.#drawingSaveTimeout = setTimeout(() => {
      if (problemId !== this.activeProblemId) {
        this.#drawingSaveTimeout = null;
        return;
      }
      void updateProblemUserDrawing({
        id: problemId,
        userDrawing: toPersistedStrokes(this.#drawingStrokes),
      });
      this.#persistedDrawingFingerprint = drawingFingerprint(
        this.#drawingStrokes,
      );
      this.#drawingSaveTimeout = null;
    }, DRAWING_SAVE_DEBOUNCE_MS);
  }

  // --- Private Effects ---

  #syncProblemChange() {
    const problem = this.problem;
    if (!problem.id || problem.id === this.activeProblemId) return;

    this.#clearPendingSaves();
    this.activeProblemId = problem.id;
    this.#userSolution = problem.userSolution ?? "";
    this.#drawingStrokes = parseStoredStrokes(problem.userDrawing);
    this.#lastDrawingFingerprint = drawingFingerprint(this.#drawingStrokes);
    this.#persistedDrawingFingerprint = this.#lastDrawingFingerprint;
    this.#inputMode = normalizeSubmissionMode(problem.lastInputMode);
    this.feedback = null;
  }

  #clearPendingSaves() {
    if (this.#textSaveTimeout) {
      clearTimeout(this.#textSaveTimeout);
      this.#textSaveTimeout = null;
    }
    if (this.#inputModeSaveTimeout) {
      clearTimeout(this.#inputModeSaveTimeout);
      this.#inputModeSaveTimeout = null;
    }
    if (this.#drawingSaveTimeout) {
      clearTimeout(this.#drawingSaveTimeout);
      this.#drawingSaveTimeout = null;
    }
  }

  // --- Public Actions ---

  async handleCheckAnswer() {
    const agentSolution = this.problem.agentSolution;
    const userSolution = getSubmissionForFeedback(
      this.#inputMode,
      this.#userSolution,
    );
    if (!agentSolution || !userSolution || this.isChecking) return;

    this.isChecking = true;
    let drawingImageData: string | undefined;

    if (this.#inputMode === "draw") {
      drawingImageData = getDrawingImageBase64(this.#drawingStrokes);
      if (!drawingImageData) {
        this.isChecking = false;
        return;
      }
    }

    try {
      const result = await runRemoteAction({
        action: () =>
          checkAnswer({
            statement: this.problem.statement,
            agentSolution,
            userSolution,
            submissionMode: this.#inputMode,
            drawingImageData,
          }),
        errorMessage: "Failed to check answer.",
      });

      if (result) this.feedback = result as Feedback;
    } finally {
      this.isChecking = false;
    }
  }

  async handleRetry(refreshProblem: () => void) {
    if (this.isRetrying) return;
    this.isRetrying = true;

    try {
      const result = await runRemoteAction({
        action: () =>
          retryProblemSolving({
            problemId: this.problem.id,
            statement: this.problem.statement,
          }),
        errorMessage: "Failed to retry problem solving.",
      });

      if (result) refreshProblem();
    } finally {
      this.isRetrying = false;
    }
  }
}
