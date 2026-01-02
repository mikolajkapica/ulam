import * as v from "valibot";

export const ExtractRequestSchema = v.object({
  file: v.object({
    data: v.string(),
    mimeType: v.string(),
    name: v.optional(v.string()),
  }),
});
export type ExtractRequest = v.InferOutput<typeof ExtractRequestSchema>;

export const ExtractResponseSchema = v.object({
  problems: v.array(
    v.object({
      id: v.string(),
      statement: v.string(),
    }),
  ),
});
export type ExtractResponse = v.InferOutput<typeof ExtractResponseSchema>;
