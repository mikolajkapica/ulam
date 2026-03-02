import * as v from "valibot";

export const checkAnswerResponseSchema = v.object({
  verdict: v.picklist(["correct", "incorrect", "partially_correct"]),
  details: v.string(),
  confidence: v.picklist(["high", "medium", "low"]),
  evidence: v.object({
    studentEvidence: v.array(v.string()),
    missingOrWrong: v.array(v.string()),
    keyChecks: v.array(
      v.object({
        check: v.string(),
        status: v.picklist(["pass", "partial", "fail"]),
        rationale: v.string(),
      }),
    ),
  }),
});

export type CheckAnswerResponse = v.InferOutput<typeof checkAnswerResponseSchema>;
