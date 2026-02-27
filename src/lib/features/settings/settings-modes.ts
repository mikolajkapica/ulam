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
