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
} from "$lib/features/collections/server/service";
import { getAuthenticatedUserOrThrow } from "$lib/server/context";

export const createCollection = command(
  v.object({
    name: v.string(),
    parentPath: v.string(),
    colorHue: v.number(),
    createdAt: v.number(),
  }),
  async (input) => {
    const user = getAuthenticatedUserOrThrow();

    await createCollectionForUser({ userId: user.id, ...input });
  },
);

export const getCollections = query(async () => {
  const user = getAuthenticatedUserOrThrow();

  return getCollectionsForUser(user.id);
});

export const getCollectionByPath = query(
  v.object({
    collectionPath: v.string(),
  }),
  async ({ collectionPath }) => {
    const user = getAuthenticatedUserOrThrow();

    return getCollectionByPathForUser(user.id, collectionPath);
  },
);

export const getDirectDescendantsOfCollection = query(
  v.object({
    collectionPath: v.string(),
  }),
  ({ collectionPath }) => {
    const user = getAuthenticatedUserOrThrow();

    return getDirectDescendantsOfCollectionForUser(user.id, collectionPath);
  },
);

export const getSheetByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
  }),
  async ({ collectionPath, sheetSlug }) => {
    const user = getAuthenticatedUserOrThrow();

    return getSheetByPathForUser({
      userId: user.id,
      collectionPath,
      sheetSlug,
    });
  },
);

export const updateCollection = command(
  v.object({
    id: v.string(),
    newName: v.optional(v.string()),
    newColorHue: v.optional(v.number()),
  }),
  async ({ id, newName, newColorHue }) => {
    const user = getAuthenticatedUserOrThrow();

    await updateCollectionForUser({
      userId: user.id,
      id,
      newName,
      newColorHue,
    });
  },
);

export const deleteCollection = command(
  v.object({ id: v.string() }),
  async ({ id }) => {
    const user = getAuthenticatedUserOrThrow();

    await deleteCollectionForUser(user.id, id);
  },
);
