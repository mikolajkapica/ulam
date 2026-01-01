import * as v from "valibot";

export const SolveRequestSchema = v.object({
  statement: v.string(),
});

export const SolveResponseSchema = v.object({
  solution: v.string(),
  hintSteps: v.array(v.string()),
});
