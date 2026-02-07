import * as v from "valibot";

export const CreateSheetSchema = v.object({
  id: v.string(),
  name: v.string(),
  createdAt: v.number(),
});

export type CreateSheetRequest = v.InferOutput<typeof CreateSheetSchema>;
