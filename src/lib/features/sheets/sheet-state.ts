export const SHEET_STATE = {
  PROCESSING: "processing",
  READY: "ready",
  FAILED: "failed",
} as const;

export type SheetState = (typeof SHEET_STATE)[keyof typeof SHEET_STATE];
