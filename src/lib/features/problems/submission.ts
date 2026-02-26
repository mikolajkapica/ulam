import type { SubmissionMode } from "$lib/features/problems/types";

const DRAW_SUBMISSION_PLACEHOLDER =
  "Student submission is attached as an image. Grade from the image only.";

export function normalizeSubmissionMode(raw: unknown): SubmissionMode {
  return raw === "draw" ? "draw" : "text";
}

export function getSubmissionForFeedback(
  mode: SubmissionMode,
  userSolution: string,
): string {
  if (mode === "draw") {
    return DRAW_SUBMISSION_PLACEHOLDER;
  }

  return userSolution.trim();
}

