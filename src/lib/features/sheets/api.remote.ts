import * as v from "valibot";
import { command } from "$app/server";
import {
  createBackgroundRunner,
  getAuthenticatedUserOrThrow,
  getUploadsBucketOrThrow,
} from "$lib/server/context";
import {
  createSheetAndExtractProblemsForUser,
  createSheetForUser,
  updateSheetStateForUser,
} from "$lib/features/sheets/server/service";
import { SHEET_STATE_VALUES } from "$lib/domain";

const uploadSheetFileSchema = v.object({
  fileData: v.string(),
  mimeType: v.string(),
  fileName: v.string(),
});

function withAuthenticatedUser<TInput extends Record<string, unknown>, TResult>(
  handler: (input: TInput & { userId: string }) => Promise<TResult>,
) {
  return async (input: TInput) => {
    const user = getAuthenticatedUserOrThrow();
    return handler({ ...input, userId: user.id });
  };
}

export const createSheet = command(
  v.object({
    id: v.string(),
    name: v.string(),
    collectionId: v.string(),
    state: v.picklist(SHEET_STATE_VALUES),
    createdAt: v.number(),
  }),
  withAuthenticatedUser(async ({ id, name, collectionId, state, createdAt, userId }) => {
    await createSheetForUser({
      userId,
      id,
      name,
      collectionId,
      state,
      createdAt,
    });
  }),
);

export const updateSheetState = command(
  v.object({
    id: v.string(),
    state: v.picklist(SHEET_STATE_VALUES),
    errorMessage: v.optional(v.nullable(v.string())),
  }),
  withAuthenticatedUser(async ({ id, state, errorMessage, userId }) => {
    await updateSheetStateForUser({
      userId,
      id,
      state,
      errorMessage,
    });
  }),
);

export const uploadSheet = command(
  v.object({
    collectionId: v.string(),
    files: v.array(uploadSheetFileSchema),
  }),
  withAuthenticatedUser(async ({ collectionId, files, userId }) => {
    const uploads = getUploadsBucketOrThrow();
    const runInBackground = createBackgroundRunner();

    return createSheetAndExtractProblemsForUser({
      userId,
      collectionId,
      files,
      uploads,
      runInBackground,
    });
  }),
);
