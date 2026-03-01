import * as v from "valibot";
import { command, query } from "$app/server";
import { DEFAULT_HIGHLIGHTING_MODE, DEFAULT_INPUT_MODE } from "$lib/domain";
import { getAuthenticatedUserOrThrow } from "$lib/server/context";
import {
  getUserSettingsByUserId,
  updateUserSettingsByUserId,
} from "$lib/features/settings/server/service";

export const getUserSettings = query(async () => {
  const user = getAuthenticatedUserOrThrow();

  return getUserSettingsByUserId(user.id);
});

export const updateUserSettings = command(
  v.object({
    defaultInputMode: v.optional(v.picklist(Object.values(DEFAULT_INPUT_MODE))),
    defaultHighlighting: v.optional(
      v.picklist(Object.values(DEFAULT_HIGHLIGHTING_MODE)),
    ),
  }),
  async (input) => {
    const user = getAuthenticatedUserOrThrow();

    await updateUserSettingsByUserId(user.id, input);
  },
);
