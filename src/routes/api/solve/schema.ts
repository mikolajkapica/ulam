import * as v from "valibot";

export const SolveRequestSchema = v.object({
  statement: v.string(),
});
export type SolveRequest = v.InferOutput<typeof SolveRequestSchema>;

export const SolveResponseSchema = v.object({
  solution: v.string(),
  hintSteps: v.array(v.string()),
});
export type SolveResponse = v.InferOutput<typeof SolveResponseSchema>;
