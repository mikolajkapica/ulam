export const DEFAULT_INPUT_MODE = {
  TEXT: "text",
  HANDWRITING: "handwriting",
} as const;

export type DefaultInputMode =
  (typeof DEFAULT_INPUT_MODE)[keyof typeof DEFAULT_INPUT_MODE];

export const DEFAULT_INPUT_MODE_VALUES = Object.values(DEFAULT_INPUT_MODE) as [
  DefaultInputMode,
  ...DefaultInputMode[],
];

export const DEFAULT_HIGHLIGHTING_MODE = {
  TEXT: "text",
  TEX: "tex",
  TYPST: "typst",
} as const;

export type DefaultHighlightingMode =
  (typeof DEFAULT_HIGHLIGHTING_MODE)[keyof typeof DEFAULT_HIGHLIGHTING_MODE];

export const DEFAULT_HIGHLIGHTING_MODE_VALUES = Object.values(
  DEFAULT_HIGHLIGHTING_MODE,
) as [DefaultHighlightingMode, ...DefaultHighlightingMode[]];

export const PROBLEM_STATE = {
  PENDING: "pending",
  PROCESSING: "processing",
  SOLVING: "solving",
  SOLVED: "solved",
  FAILED: "failed",
} as const;

export type ProblemState = (typeof PROBLEM_STATE)[keyof typeof PROBLEM_STATE];

export const PROBLEM_STATE_VALUES = Object.values(PROBLEM_STATE) as [
  ProblemState,
  ...ProblemState[],
];

export const PROBLEM_IN_FLIGHT_STATES = new Set<ProblemState>([
  PROBLEM_STATE.PENDING,
  PROBLEM_STATE.PROCESSING,
  PROBLEM_STATE.SOLVING,
]);

export const SHEET_STATE = {
  PROCESSING: "processing",
  READY: "ready",
  FAILED: "failed",
} as const;

export type SheetState = (typeof SHEET_STATE)[keyof typeof SHEET_STATE];

export const SHEET_STATE_VALUES = Object.values(SHEET_STATE) as [
  SheetState,
  ...SheetState[],
];

export const SUBMISSION_MODE = {
  TEXT: "text",
  DRAW: "draw",
} as const;

export type SubmissionMode =
  (typeof SUBMISSION_MODE)[keyof typeof SUBMISSION_MODE];

export const SUBMISSION_MODE_VALUES = Object.values(SUBMISSION_MODE) as [
  SubmissionMode,
  ...SubmissionMode[],
];

export function isProblemInFlight(state: ProblemState | null | undefined) {
  return state ? PROBLEM_IN_FLIGHT_STATES.has(state) : false;
}

export function parseSubmissionMode(
  raw: unknown,
  fallback: SubmissionMode = SUBMISSION_MODE.TEXT,
) {
  return raw === SUBMISSION_MODE.DRAW ? SUBMISSION_MODE.DRAW : fallback;
}
