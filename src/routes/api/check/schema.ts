import * as v from "valibot";

export const CheckRequestSchema = v.object({
  statement: v.string(),
  solution: v.string(),
  userSolution: v.string(),
});
export const CheckResponseSchema = v.object({
  verdict: v.picklist(["correct", "incorrect", "partially_correct"]),
  details: v.string(),
  confidence: v.picklist(["high", "medium", "low"]),
  isCorrect: v.boolean(),
});
export type CheckResponse = v.InferOutput<typeof CheckResponseSchema>;
