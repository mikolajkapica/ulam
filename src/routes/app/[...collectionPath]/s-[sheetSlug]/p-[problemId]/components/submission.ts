import {
  SUBMISSION_MODE,
} from "$lib/features/problems/submission-mode";
import type { SubmissionMode } from "./types";

const DRAW_SUBMISSION_PLACEHOLDER =
  "Student submission is attached as an image. Grade from the image only.";

export function normalizeSubmissionMode(raw: unknown): SubmissionMode {
  return raw === SUBMISSION_MODE.DRAW ? SUBMISSION_MODE.DRAW : SUBMISSION_MODE.TEXT;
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


