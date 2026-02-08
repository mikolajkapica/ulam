import * as v from "valibot";

export const CreateSheetSchema = v.object({
  id: v.string(),
  name: v.string(),
  createdAt: v.number(),
});

export type CreateSheetRequest = v.InferOutput<typeof CreateSheetSchema>;

export const UpdateSheetSchema = v.object({
  id: v.string(),
  name: v.string(),
});

export type UpdateSheetRequest = v.InferOutput<typeof UpdateSheetSchema>;

export const DeleteSheetSchema = v.object({
  id: v.string(),
});

export type DeleteSheetRequest = v.InferOutput<typeof DeleteSheetSchema>;
