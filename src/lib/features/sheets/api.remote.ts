import * as v from "valibot";
import { command, query } from "$app/server";
import { error } from "@sveltejs/kit";
import { SHEET_STATE, type SheetState } from "$lib/features/sheets/sheet-state";
import {
  createBackgroundRunner,
  getUser,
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

const sheetStateValues = Object.values(SHEET_STATE) as [
  SheetState,
  ...SheetState[],
];

export const createSheet = command(
  v.object({
    id: v.string(),
    name: v.string(),
    collectionId: v.string(),
    state: v.picklist(sheetStateValues),
    createdAt: v.number(),
  }),
  async ({ id, name, collectionId, state, createdAt }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await createSheetForUser({
      userId: user.id,
      id,
      name,
      collectionId,
      state,
      createdAt,
    });
    getSheetsByCollectionId(collectionId).refresh();
  },
);

export const getSheetsByCollectionId = query(
  v.nullable(v.string()),
  async (collectionId) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return getSheetsByCollectionIdForUser(user.id, collectionId);
  },
);

export const updateSheet = command(
  v.object({
    id: v.string(),
    newCollectionId: v.optional(v.nullable(v.string())),
    newName: v.optional(v.string()),
  }),
  async ({ id, newName, newCollectionId }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateSheetForUser({
      userId: user.id,
      id,
      newCollectionId,
      newName,
    });
  },
);

export const deleteSheet = command(
  v.object({ id: v.string() }),
  async ({ id }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await deleteSheetForUser(user.id, id);
  },
);

export const updateSheetState = command(
  v.object({
    id: v.string(),
    state: v.picklist(sheetStateValues),
    errorMessage: v.optional(v.nullable(v.string())),
  }),
  async ({ id, state, errorMessage }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateSheetStateForUser({
      userId: user.id,
      id,
      state,
      errorMessage,
    });
  },
);

export const retryExtraction = command(
  v.object({ sheetId: v.string() }),
  async ({ sheetId }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    const runInBackground = createBackgroundRunner();
    const uploads = getUploadsBucketOrThrow();

    return retryExtractionForUser({
      userId: user.id,
      sheetId,
      uploads,
      runInBackground,
    });
  },
);

export const getSheetUploads = query(
  v.object({ sheetId: v.string() }),
  async ({ sheetId }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return getSheetUploadsForUser(user.id, sheetId);
  },
);

