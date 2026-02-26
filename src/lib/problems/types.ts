export type SubmissionMode = "text" | "draw";

export type FeedbackVerdict = "correct" | "incorrect" | "partially_correct";

export type Feedback = {
  isCorrect: boolean;
  verdict: FeedbackVerdict;
  details: string;
  confidence?: "high" | "medium" | "low";
};
