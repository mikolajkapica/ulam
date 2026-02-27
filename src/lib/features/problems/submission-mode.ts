export const SUBMISSION_MODE = {
  TEXT: "text",
  DRAW: "draw",
} as const;

export type SubmissionMode =
  (typeof SUBMISSION_MODE)[keyof typeof SUBMISSION_MODE];
