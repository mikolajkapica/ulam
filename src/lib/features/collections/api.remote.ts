import * as v from "valibot";
import { command, query } from "$app/server";
import {
  createCollectionForUser,
  deleteCollectionForUser,
  getCollectionByPathForUser,
  getCollectionsForUser,
  getDirectDescendantsOfCollectionForUser,
  getSheetByPathForUser,
  updateCollectionForUser,
} from "$lib/server/collections/service";
import { getAuthenticatedUserOrThrow } from "$lib/server/context";

export const createCollection = command(
  v.object({
    name: v.string(),
    parentPath: v.string(),
    colorHue: v.number(),
    createdAt: v.number(),
  }),
  async (input) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await createCollectionForUser({ userId, ...input });
  },
);

export const getCollections = query(async () => {
  const { id: userId } = getAuthenticatedUserOrThrow();
  return getCollectionsForUser(userId);
});

export const getCollectionByPath = query(
  v.object({
    collectionPath: v.string(),
  }),
  async ({ collectionPath }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    return getCollectionByPathForUser(userId, collectionPath);
  },
);

export const getDirectDescendantsOfCollection = query(
  v.object({
    collectionPath: v.string(),
  }),
  ({ collectionPath }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    return getDirectDescendantsOfCollectionForUser(userId, collectionPath);
  },
);

export const getSheetByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
  }),
  async ({ collectionPath, sheetSlug }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    return getSheetByPathForUser({ userId, collectionPath, sheetSlug });
  },
);

export const updateCollection = command(
  v.object({
    id: v.string(),
    newName: v.optional(v.string()),
    newColorHue: v.optional(v.number()),
  }),
  async ({ id, newName, newColorHue }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await updateCollectionForUser({ userId, id, newName, newColorHue });
  },
);

export const deleteCollection = command(
  v.object({ id: v.string() }),
  async ({ id }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await deleteCollectionForUser(userId, id);
  },
);
