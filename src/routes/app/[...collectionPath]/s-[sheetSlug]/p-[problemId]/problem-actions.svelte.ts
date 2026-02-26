import { checkAnswer, retryProblemSolving } from "$lib/problems/api.remote";
import { getDrawingImageBase64 } from "$lib/problems/drawing";
import { getSubmissionForFeedback } from "$lib/problems/submission";
import type { Feedback } from "$lib/problems/types";
import type { Problem } from "$lib/server/db/schema";
import { runRemoteAction } from "$lib/utils";
import type { ProblemDraft } from "./problem-draft.svelte";

export class ProblemActions {
  #getProblem: () => Problem;
  #draft: ProblemDraft;
  #refreshProblem: () => void;

  isChecking = $state(false);
  isRetrying = $state(false);

  constructor(
    getProblem: () => Problem,
    draft: ProblemDraft,
    refreshProblem: () => void,
  ) {
    this.#getProblem = getProblem;
    this.#draft = draft;
    this.#refreshProblem = refreshProblem;
  }

  get problem() {
    return this.#getProblem() || {};
  }

  get canCheckAnswer() {
    return Boolean(
      !this.isChecking &&
        this.problem.agentSolution &&
        (this.#draft.inputMode === "text"
          ? this.#draft.userSolution.trim().length > 0
          : this.#draft.drawingStrokes.length > 0),
    );
  }

  async handleCheckAnswer() {
    const agentSolution = this.problem.agentSolution;
    const submission = getSubmissionForFeedback(
      this.#draft.inputMode,
      this.#draft.userSolution,
    );
    if (!agentSolution || !submission || this.isChecking) return;

    this.isChecking = true;
    let drawingImageData: string | undefined;

    if (this.#draft.inputMode === "draw") {
      drawingImageData = getDrawingImageBase64(this.#draft.drawingStrokes);
      if (!drawingImageData) {
        this.isChecking = false;
        return;
      }
    }

    const result = await runRemoteAction({
      action: () =>
        checkAnswer({
          statement: this.problem.statement,
          agentSolution,
          userSolution: submission,
          submissionMode: this.#draft.inputMode,
          drawingImageData,
        }),
      errorMessage: "Failed to check answer.",
      onFinally: () => {
        this.isChecking = false;
      },
    });

    if (result) this.#draft.feedback = result as Feedback;
  }

  async handleRetry() {
    if (this.isRetrying) return;
    this.isRetrying = true;

    const result = await runRemoteAction({
      action: () =>
        retryProblemSolving({
          problemId: this.problem.id,
          statement: this.problem.statement,
        }),
      errorMessage: "Failed to retry problem solving.",
      onFinally: () => {
        this.isRetrying = false;
      },
    });

    if (result) this.#refreshProblem();
  }
}
