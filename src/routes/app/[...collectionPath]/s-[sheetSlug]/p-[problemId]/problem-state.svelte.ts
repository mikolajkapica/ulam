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

  activeProblemId = $state("");
  userSolution = $state("");
  drawingStrokes = $state<Stroke[]>([]);
  lastDrawingFingerprint = $state("");
  inputMode = $state<SubmissionMode>("text");
  isChecking = $state(false);
  isRetrying = $state(false);
  feedback = $state<Feedback | null>(null);

  constructor(getProblem: () => Problem, refreshProblem: () => void) {
    this.#getProblem = getProblem;

    // Initialize values safely on first load
    const initialProblem = this.problem;
    if (initialProblem && initialProblem.id) {
      this.activeProblemId = initialProblem.id;
      this.userSolution = initialProblem.userSolution ?? "";
      this.drawingStrokes = parseStoredStrokes(initialProblem.userDrawing);
      this.lastDrawingFingerprint = drawingFingerprint(this.drawingStrokes);
      this.inputMode = normalizeSubmissionMode(initialProblem.lastInputMode);
    }

    // Encapsulated Polling
    usePollingRefresh({
      shouldPoll: () => this.isProblemPending || this.isProblemGenerating,
      refresh: refreshProblem,
    });

    // Reactive Side Effects (These safely skip SSR automatically)
    $effect(() => this.#syncProblemChange());
    $effect(() => this.#persistText());
    $effect(() => this.#persistInputMode());
    $effect(() => this.#persistDrawing());
    $effect(() => this.#clearFeedbackOnDrawingChange());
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

  // --- Private Effects ---

  #syncProblemChange() {
    if (!this.problem.id || this.problem.id === this.activeProblemId) return;

    this.activeProblemId = this.problem.id;
    this.userSolution = this.problem.userSolution ?? "";
    this.drawingStrokes = parseStoredStrokes(this.problem.userDrawing);
    this.lastDrawingFingerprint = drawingFingerprint(this.drawingStrokes);
    this.inputMode = normalizeSubmissionMode(this.problem.lastInputMode);
    this.feedback = null;
  }

  #persistText() {
    if (this.problem.id !== this.activeProblemId) return;
    const persisted = this.problem.userSolution ?? "";
    if (this.userSolution === persisted) return;

    const saveTimeout = setTimeout(() => {
      void updateProblemUserSolution({
        id: this.problem.id,
        userSolution: this.userSolution,
      });
    }, TEXT_SAVE_DEBOUNCE_MS);
    return () => clearTimeout(saveTimeout);
  }

  #persistInputMode() {
    if (this.problem.id !== this.activeProblemId) return;
    const persisted = normalizeSubmissionMode(this.problem.lastInputMode);
    if (this.inputMode === persisted) return;

    const saveTimeout = setTimeout(() => {
      void updateProblemInputMode({
        id: this.problem.id,
        inputMode: this.inputMode,
      });
    }, INPUT_MODE_SAVE_DEBOUNCE_MS);
    return () => clearTimeout(saveTimeout);
  }

  #persistDrawing() {
    if (this.problem.id !== this.activeProblemId) return;

    const currentFingerprint = drawingFingerprint(this.drawingStrokes);
    const persistedFingerprint = drawingFingerprint(
      parseStoredStrokes(this.problem.userDrawing),
    );
    if (currentFingerprint === persistedFingerprint) return;

    const saveTimeout = setTimeout(() => {
      void updateProblemUserDrawing({
        id: this.problem.id,
        userDrawing: toPersistedStrokes(this.drawingStrokes),
      });
    }, DRAWING_SAVE_DEBOUNCE_MS);
    return () => clearTimeout(saveTimeout);
  }

  #clearFeedbackOnDrawingChange() {
    if (this.problem.id !== this.activeProblemId) return;
    const currentFingerprint = drawingFingerprint(this.drawingStrokes);
    if (currentFingerprint === this.lastDrawingFingerprint) return;

    this.lastDrawingFingerprint = currentFingerprint;
    this.feedback = null;
  }

  // --- Public Actions ---

  async handleCheckAnswer() {
    const agentSolution = this.problem.agentSolution;
    const submission = getSubmissionForFeedback(
      this.inputMode,
      this.userSolution,
    );

    if (!submission || !agentSolution || this.isChecking) return;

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
            userSolution: submission,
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
