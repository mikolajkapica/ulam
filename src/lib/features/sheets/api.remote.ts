import * as v from "valibot";
import { command, query } from "$app/server";
import { getAuthenticatedUserOrThrow } from "$lib/server/context";
import {
  createSheetForUser,
  deleteSheetForUser,
  getSheetUploadsForUser,
  getSheetsByCollectionIdForUser,
  updateSheetForUser,
  updateSheetStateForUser,
} from "$lib/features/sheets/server/service";
import { SHEET_STATE, type SheetState } from "$lib/domain";
import { getSheetByPathForUser } from "../collections/server/service";
import { getProblemTitlesForSheetByUserId } from "../problems/server/service";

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
    const user = getAuthenticatedUserOrThrow();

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
    const user = getAuthenticatedUserOrThrow();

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
    const user = getAuthenticatedUserOrThrow();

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
    const user = getAuthenticatedUserOrThrow();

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
    const user = getAuthenticatedUserOrThrow();

    await updateSheetStateForUser({
      userId: user.id,
      id,
      state,
      errorMessage,
    });
  },
);

export const getSheetUploads = query(
  v.object({ sheetId: v.string() }),
  async ({ sheetId }) => {
    const user = getAuthenticatedUserOrThrow();

    return getSheetUploadsForUser(user.id, sheetId);
  },
);

export const getSheetWithProblemsByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
  }),
  async ({ collectionPath, sheetSlug }) => {
    const user = getAuthenticatedUserOrThrow();

    const sheet = await getSheetByPathForUser({
      userId: user.id,
      collectionPath,
      sheetSlug,
    });
    const titlesData = await getProblemTitlesForSheetByUserId(
      user.id,
      sheet.id,
    );

    return {
      sheet,
      groups: titlesData.groups,
    };
  },
);
