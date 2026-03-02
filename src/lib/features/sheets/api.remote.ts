import * as v from "valibot";
import { command } from "$app/server";
import { getAuthenticatedUserOrThrow } from "$lib/server/context";
import {
  createSheetForUser,
  updateSheetStateForUser,
} from "$lib/features/sheets/server/service";
import { SHEET_STATE_VALUES } from "$lib/domain";

export const createSheet = command(
  v.object({
    id: v.string(),
    name: v.string(),
    collectionId: v.string(),
    state: v.picklist(SHEET_STATE_VALUES),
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
  },
);

export const updateSheetState = command(
  v.object({
    id: v.string(),
    state: v.picklist(SHEET_STATE_VALUES),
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
