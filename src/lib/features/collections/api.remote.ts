import * as v from "valibot";
import { command, query } from "$app/server";
import { error } from "@sveltejs/kit";
import {
  createCollectionForUser,
  deleteCollectionForUser,
  getCollectionByPathForUser,
  getCollectionsForUser,
  getDirectDescendantsOfCollectionForUser,
  getSheetByPathForUser,
  updateCollectionForUser,
} from "$lib/features/collections/server/service";
import { getUser } from "$lib/server/context";

export const createCollection = command(
  v.object({
    name: v.string(),
    parentPath: v.string(),
    colorHue: v.number(),
    createdAt: v.number(),
  }),
  async (input) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await createCollectionForUser({ userId: user.id, ...input });
  },
);

export const getCollections = query(async () => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return getCollectionsForUser(user.id);
});

export const getCollectionByPath = query(
  v.object({
    collectionPath: v.string(),
  }),
  async ({ collectionPath }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return getCollectionByPathForUser(user.id, collectionPath);
  },
);

export const getDirectDescendantsOfCollection = query(
  v.object({
    collectionPath: v.string(),
  }),
  ({ collectionPath }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return getDirectDescendantsOfCollectionForUser(user.id, collectionPath);
  },
);

export const getSheetByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
  }),
  async ({ collectionPath, sheetSlug }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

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
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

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
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await deleteCollectionForUser(user.id, id);
  },
);
