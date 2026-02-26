import type { Stroke } from "$lib/components/HandwritingInput/types";
import {
  updateProblemInputMode,
  updateProblemUserDrawing,
  updateProblemUserSolution,
} from "$lib/problems/api.remote";
import {
  drawingFingerprint,
  parseStoredStrokes,
  toPersistedStrokes,
} from "$lib/problems/drawing";
import { normalizeSubmissionMode } from "$lib/problems/submission";
import type { Feedback, SubmissionMode } from "$lib/problems/types";
import type { Problem } from "$lib/server/db/schema";
import {
  cancelDebounced,
  watchDebounced,
} from "$lib/utils/debounced-watch.svelte";

const TEXT_SAVE_DEBOUNCE_MS = 350;
const DRAWING_SAVE_DEBOUNCE_MS = 350;
const INPUT_MODE_SAVE_DEBOUNCE_MS = 150;

export class ProblemDraft {
  #getProblem: () => Problem;
  #lastDrawingFingerprint = "";
  #persistedDrawingFingerprint = "";
  #currentDrawingFingerprint = "";
  #cancelPendingSaves: () => void = () => {};

  activeProblemId = $state("");
  userSolution = $state("");
  drawingStrokes = $state.raw<Stroke[]>([]);
  inputMode = $state<SubmissionMode>("text");
  feedback = $state<Feedback | null>(null);

  constructor(getProblem: () => Problem) {
    this.#getProblem = getProblem;
    this.#syncFromProblem(this.problem);
    this.#setupPersistence();

    $effect(() => {
      const problem = this.problem;
      if (!problem.id || problem.id === this.activeProblemId) return;

      this.#cancelPendingSaves();
      this.#syncFromProblem(problem);
    });

    $effect(() => () => this.#cancelPendingSaves());
  }

  get problem() {
    return this.#getProblem() || {};
  }

  clearFeedback() {
    this.feedback = null;
  }

  #setupPersistence() {
    const saveText = watchDebounced({
      source: () => this.userSolution,
      delayMs: () => TEXT_SAVE_DEBOUNCE_MS,
      run: (value) => {
        if (!this.activeProblemId) return;
        void updateProblemUserSolution({
          id: this.activeProblemId,
          userSolution: value,
        });
      },
      isSynced: (value) => value === (this.problem.userSolution ?? ""),
    });

    const saveInputMode = watchDebounced({
      source: () => this.inputMode,
      delayMs: () => INPUT_MODE_SAVE_DEBOUNCE_MS,
      run: (value) => {
        if (!this.activeProblemId) return;
        void updateProblemInputMode({
          id: this.activeProblemId,
          inputMode: value,
        });
      },
      isSynced: (value) =>
        value === normalizeSubmissionMode(this.problem.lastInputMode),
    });

    const saveDrawing = watchDebounced({
      source: () => this.drawingStrokes,
      delayMs: () => DRAWING_SAVE_DEBOUNCE_MS,
      onValueChange: (value) => {
        this.#currentDrawingFingerprint = drawingFingerprint(value);
        if (this.#currentDrawingFingerprint !== this.#lastDrawingFingerprint) {
          this.#lastDrawingFingerprint = this.#currentDrawingFingerprint;
          this.feedback = null;
        }
      },
      run: (value) => {
        if (!this.activeProblemId) return;
        void updateProblemUserDrawing({
          id: this.activeProblemId,
          userDrawing: toPersistedStrokes(value),
        });
        this.#persistedDrawingFingerprint = drawingFingerprint(value);
      },
      isSynced: () =>
        this.#currentDrawingFingerprint === this.#persistedDrawingFingerprint,
    });

    this.#cancelPendingSaves = () =>
      cancelDebounced(saveText, saveInputMode, saveDrawing);
  }

  #syncFromProblem(problem: Problem) {
    if (!problem.id) return;

    this.activeProblemId = problem.id;
    this.userSolution = problem.userSolution ?? "";
    this.drawingStrokes = parseStoredStrokes(problem.userDrawing);
    this.#lastDrawingFingerprint = drawingFingerprint(this.drawingStrokes);
    this.#persistedDrawingFingerprint = this.#lastDrawingFingerprint;
    this.#currentDrawingFingerprint = this.#lastDrawingFingerprint;
    this.inputMode = normalizeSubmissionMode(problem.lastInputMode);
    this.feedback = null;
  }
}
