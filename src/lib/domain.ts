function defineStringEnum<const TValues extends Record<string, string>>(
  valuesByKey: TValues,
) {
  type TValue = TValues[keyof TValues];

  const values = Object.values(valuesByKey) as TValue[];
  const [first, ...rest] = values;
  if (!first) {
    throw new Error("String enum definition must include at least one value");
  }

  const tuple = [first, ...rest] as [TValue, ...TValue[]];
  const valueSet = new Set<TValue>(tuple);

  const isValue = (value: unknown): value is TValue =>
    typeof value === "string" && valueSet.has(value as TValue);

  return {
    values: tuple,
    valueSet,
    isValue,
  };
}

export const DEFAULT_INPUT_MODE = {
  TEXT: "text",
  HANDWRITING: "handwriting",
} as const;

export type DefaultInputMode =
  (typeof DEFAULT_INPUT_MODE)[keyof typeof DEFAULT_INPUT_MODE];

const defaultInputModeEnum = defineStringEnum(DEFAULT_INPUT_MODE);

export const DEFAULT_INPUT_MODE_VALUES = defaultInputModeEnum.values;

export const DEFAULT_HIGHLIGHTING_MODE = {
  TEXT: "text",
  TEX: "tex",
  TYPST: "typst",
} as const;

export type DefaultHighlightingMode =
  (typeof DEFAULT_HIGHLIGHTING_MODE)[keyof typeof DEFAULT_HIGHLIGHTING_MODE];

const defaultHighlightingModeEnum = defineStringEnum(DEFAULT_HIGHLIGHTING_MODE);

export const DEFAULT_HIGHLIGHTING_MODE_VALUES = defaultHighlightingModeEnum.values;

export const PROBLEM_STATE = {
  PENDING: "pending",
  PROCESSING: "processing",
  SOLVING: "solving",
  SOLVED: "solved",
  FAILED: "failed",
} as const;

export type ProblemState = (typeof PROBLEM_STATE)[keyof typeof PROBLEM_STATE];

const problemStateEnum = defineStringEnum(PROBLEM_STATE);

export const PROBLEM_STATE_VALUES = problemStateEnum.values;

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

const sheetStateEnum = defineStringEnum(SHEET_STATE);

export const SHEET_STATE_VALUES = sheetStateEnum.values;

export const SUBMISSION_MODE = {
  TEXT: "text",
  DRAW: "draw",
} as const;

export type SubmissionMode =
  (typeof SUBMISSION_MODE)[keyof typeof SUBMISSION_MODE];

const submissionModeEnum = defineStringEnum(SUBMISSION_MODE);

export const SUBMISSION_MODE_VALUES = submissionModeEnum.values;

export function isSubmissionMode(value: unknown): value is SubmissionMode {
  return submissionModeEnum.isValue(value);
}

export function isProblemInFlight(state: ProblemState | null | undefined): boolean {
  return state ? PROBLEM_IN_FLIGHT_STATES.has(state) : false;
}

export function parseSubmissionMode(
  raw: unknown,
  fallback: SubmissionMode = SUBMISSION_MODE.TEXT,
): SubmissionMode {
  return isSubmissionMode(raw) ? raw : fallback;
}
