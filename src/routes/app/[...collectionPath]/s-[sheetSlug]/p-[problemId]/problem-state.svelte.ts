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
import { useDebounce, watch } from "runed";
import type { Feedback, SubmissionMode } from "$lib/problems/types";
import type { Stroke } from "$lib/components/HandwritingInput/types";
import type { Problem } from "$lib/server/db/schema";

const TEXT_SAVE_DEBOUNCE_MS = 350;
const DRAWING_SAVE_DEBOUNCE_MS = 350;
const INPUT_MODE_SAVE_DEBOUNCE_MS = 150;

export class ProblemState {
  #getProblem: () => Problem;
  #lastDrawingFingerprint = "";
  #persistedDrawingFingerprint = "";

  userSolution = $state("");
  drawingStrokes = $state.raw<Stroke[]>([]);
  inputMode = $state<SubmissionMode>("text");

  activeProblemId = $state("");
  isChecking = $state(false);
  isRetrying = $state(false);
  feedback = $state<Feedback | null>(null);

  #debouncedSaveText = useDebounce(() => {
    void updateProblemUserSolution({
      id: this.activeProblemId,
      userSolution: this.userSolution,
    });
  }, () => TEXT_SAVE_DEBOUNCE_MS);

  #debouncedSaveInputMode = useDebounce(() => {
    void updateProblemInputMode({
      id: this.activeProblemId,
      inputMode: this.inputMode,
    });
  }, () => INPUT_MODE_SAVE_DEBOUNCE_MS);

  #debouncedSaveDrawing = useDebounce(() => {
    void updateProblemUserDrawing({
      id: this.activeProblemId,
      userDrawing: toPersistedStrokes(this.drawingStrokes),
    });
    this.#persistedDrawingFingerprint = drawingFingerprint(this.drawingStrokes);
  }, () => DRAWING_SAVE_DEBOUNCE_MS);

  constructor(getProblem: () => Problem, refreshProblem: () => void) {
    this.#getProblem = getProblem;
    const problem = this.problem;
    if (problem.id) {
      this.activeProblemId = problem.id;
      this.userSolution = problem.userSolution ?? "";
      this.drawingStrokes = parseStoredStrokes(problem.userDrawing);
      this.#lastDrawingFingerprint = drawingFingerprint(this.drawingStrokes);
      this.#persistedDrawingFingerprint = this.#lastDrawingFingerprint;
      this.inputMode = normalizeSubmissionMode(problem.lastInputMode);
    }

    usePollingRefresh({
      shouldPoll: () => this.isProblemPending || this.isProblemGenerating,
      refresh: refreshProblem,
    });

    watch(
      () => this.userSolution,
      () => {
        if (this.userSolution === (this.problem.userSolution ?? "")) {
          this.#debouncedSaveText.cancel();
          return;
        }
        this.#debouncedSaveText();
      },
      { lazy: true },
    );

    watch(
      () => this.inputMode,
      () => {
        if (this.inputMode === normalizeSubmissionMode(this.problem.lastInputMode)) {
          this.#debouncedSaveInputMode.cancel();
          return;
        }
        this.#debouncedSaveInputMode();
      },
      { lazy: true },
    );

    watch(
      () => this.drawingStrokes,
      () => {
        const currentFingerprint = drawingFingerprint(this.drawingStrokes);
        if (currentFingerprint !== this.#lastDrawingFingerprint) {
          this.#lastDrawingFingerprint = currentFingerprint;
          this.feedback = null;
        }

        if (currentFingerprint === this.#persistedDrawingFingerprint) {
          this.#debouncedSaveDrawing.cancel();
          return;
        }
        this.#debouncedSaveDrawing();
      },
      { lazy: true },
    );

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
        (this.inputMode === "text"
          ? this.userSolution.trim().length > 0
          : this.drawingStrokes.length > 0),
    );
  }

  // --- Private Methods ---

  #syncProblemChange() {
    const problem = this.problem;
    if (!problem.id || problem.id === this.activeProblemId) return;

    this.#clearPendingSaves();
    this.activeProblemId = problem.id;
    this.userSolution = problem.userSolution ?? "";
    this.drawingStrokes = parseStoredStrokes(problem.userDrawing);
    this.#lastDrawingFingerprint = drawingFingerprint(this.drawingStrokes);
    this.#persistedDrawingFingerprint = this.#lastDrawingFingerprint;
    this.inputMode = normalizeSubmissionMode(problem.lastInputMode);
    this.feedback = null;
  }

  #clearPendingSaves() {
    this.#debouncedSaveText.cancel();
    this.#debouncedSaveInputMode.cancel();
    this.#debouncedSaveDrawing.cancel();
  }

  // --- Public Actions ---

  async handleCheckAnswer() {
    const agentSolution = this.problem.agentSolution;
    const userSolution = getSubmissionForFeedback(
      this.inputMode,
      this.userSolution,
    );
    if (!agentSolution || !userSolution || this.isChecking) return;

    this.isChecking = true;
    let drawingImageData: string | undefined;

    if (this.inputMode === "draw") {
      drawingImageData = getDrawingImageBase64(this.drawingStrokes);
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
            submissionMode: this.inputMode,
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
