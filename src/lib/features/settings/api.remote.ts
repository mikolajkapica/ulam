import * as v from "valibot";
import { command, query } from "$app/server";
import { error } from "@sveltejs/kit";
import { DEFAULT_HIGHLIGHTING_MODE, DEFAULT_INPUT_MODE } from "$lib/domain";
import { getUser } from "$lib/server/context";
import {
  getUserSettingsByUserId,
  updateUserSettingsByUserId,
} from "$lib/features/settings/server/service";

export const getUserSettings = query(async () => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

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
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateUserSettingsByUserId(user.id, input);
  },
);
