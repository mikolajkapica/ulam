export const PROBLEM_STATE = {
  PENDING: "pending",
  PROCESSING: "processing",
  SOLVING: "solving",
  SOLVED: "solved",
  FAILED: "failed",
} as const;

export type ProblemState = (typeof PROBLEM_STATE)[keyof typeof PROBLEM_STATE];
