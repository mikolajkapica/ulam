export const DEFAULT_INPUT_MODE = {
  TEXT: "text",
  HANDWRITING: "handwriting",
} as const;

export type DefaultInputMode =
  (typeof DEFAULT_INPUT_MODE)[keyof typeof DEFAULT_INPUT_MODE];

export const DEFAULT_HIGHLIGHTING_MODE = {
  TEXT: "text",
  TEX: "tex",
  TYPST: "typst",
} as const;

export type DefaultHighlightingMode =
  (typeof DEFAULT_HIGHLIGHTING_MODE)[keyof typeof DEFAULT_HIGHLIGHTING_MODE];

export const PROBLEM_STATE = {
  PENDING: "pending",
  PROCESSING: "processing",
  SOLVING: "solving",
  SOLVED: "solved",
  FAILED: "failed",
} as const;

export type ProblemState = (typeof PROBLEM_STATE)[keyof typeof PROBLEM_STATE];

export const SHEET_STATE = {
  PROCESSING: "processing",
  READY: "ready",
  FAILED: "failed",
} as const;

export type SheetState = (typeof SHEET_STATE)[keyof typeof SHEET_STATE];

export const SUBMISSION_MODE = {
  TEXT: "text",
  DRAW: "draw",
} as const;

export type SubmissionMode =
  (typeof SUBMISSION_MODE)[keyof typeof SUBMISSION_MODE];
