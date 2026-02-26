import * as v from "valibot";
import { command, query } from "$app/server";
import {
  createBackgroundRunner,
  getAuthenticatedUserOrThrow,
  getUploadsBucketOrThrow,
} from "$lib/server/context";
import {
  createSheetForUser,
  deleteSheetForUser,
  getSheetUploadsForUser,
  getSheetsByCollectionIdForUser,
  retryExtractionForUser,
  updateSheetForUser,
  updateSheetStateForUser,
} from "$lib/server/sheets/service";

export const createSheet = command(
  v.object({
    id: v.string(),
    name: v.string(),
    collectionId: v.string(),
    state: v.string(),
    createdAt: v.number(),
  }),
  async ({ id, name, collectionId, state, createdAt }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await createSheetForUser({ userId, id, name, collectionId, state, createdAt });
    getSheetsByCollectionId(collectionId).refresh();
  },
);

export const getSheetsByCollectionId = query(
  v.nullable(v.string()),
  async (collectionId) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    return getSheetsByCollectionIdForUser(userId, collectionId);
  },
);

export const updateSheet = command(
  v.object({
    id: v.string(),
    oldCollectionId: v.nullable(v.string()),
    newCollectionId: v.optional(v.nullable(v.string())),
    newName: v.optional(v.string()),
  }),
  async ({ id, newName, oldCollectionId: _oldCollectionId, newCollectionId }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await updateSheetForUser({ userId, id, newCollectionId, newName });
  },
);

export const deleteSheet = command(
  v.object({
    id: v.string(),
    collectionId: v.nullable(v.string()),
  }),
  async ({ id }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await deleteSheetForUser(userId, id);
  },
);

export const updateSheetState = command(
  v.object({
    id: v.string(),
    state: v.string(),
    errorMessage: v.optional(v.nullable(v.string())),
  }),
  async ({ id, state, errorMessage }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await updateSheetStateForUser({ userId, id, state, errorMessage });
  },
);

export const retryExtraction = command(
  v.object({ sheetId: v.string() }),
  async ({ sheetId }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    const runInBackground = createBackgroundRunner();
    const uploads = getUploadsBucketOrThrow();

    return retryExtractionForUser({
      userId,
      sheetId,
      uploads,
      runInBackground,
    });
  },
);

export const getSheetUploads = query(
  v.object({ sheetId: v.string() }),
  async ({ sheetId }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    return getSheetUploadsForUser(userId, sheetId);
  },
);
