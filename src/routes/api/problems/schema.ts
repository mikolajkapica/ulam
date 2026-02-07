import * as v from "valibot";

export const CreateProblemSchema = v.object({
  id: v.string(),
  sheetId: v.string(),
  statement: v.string(),
  state: v.string(),
  userSolution: v.nullable(v.string()),
  agentSolution: v.nullable(v.string()),
  hintSteps: v.nullable(v.string()),
  createdAt: v.number(),
});

export const CreateProblemsSchema = v.array(CreateProblemSchema);

export const UpdateProblemSchema = v.object({
  userSolution: v.optional(v.string()),
  agentSolution: v.optional(v.string()),
  hintSteps: v.optional(v.string()),
});

export type CreateProblemsRequest = v.InferOutput<typeof CreateProblemsSchema>;
export type UpdateProblemRequest = v.InferOutput<typeof UpdateProblemSchema>;
