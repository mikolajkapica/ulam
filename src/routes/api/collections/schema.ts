import * as v from "valibot";

export const CreateCollectionSchema = v.object({
  id: v.string(),
  name: v.string(),
  color: v.string(),
  createdAt: v.number(),
});

export type CreateCollectionRequest = v.InferOutput<
  typeof CreateCollectionSchema
>;

export const UpdateCollectionSchema = v.object({
  id: v.string(),
  name: v.optional(v.string()),
  color: v.optional(v.string()),
});

export type UpdateCollectionRequest = v.InferOutput<
  typeof UpdateCollectionSchema
>;

export const DeleteCollectionSchema = v.object({
  id: v.string(),
});

export type DeleteCollectionRequest = v.InferOutput<
  typeof DeleteCollectionSchema
>;
