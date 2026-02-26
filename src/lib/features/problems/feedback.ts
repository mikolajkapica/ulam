import type { FeedbackVerdict } from "$lib/features/problems/types";

export const FEEDBACK_TONE_BY_VERDICT: Record<FeedbackVerdict, string> = {
  correct: "bg-muted text-foreground",
  partially_correct: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  incorrect: "bg-destructive/10 text-destructive",
};

export const FEEDBACK_HEADING_BY_VERDICT: Record<FeedbackVerdict, string> = {
  correct: "Correct",
  partially_correct: "Partially correct",
  incorrect: "Incorrect",
};

