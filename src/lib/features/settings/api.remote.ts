import * as v from "valibot";
import { command, query } from "$app/server";
import { getAuthenticatedUserOrThrow } from "$lib/server/context";
import {
  getUserSettingsByUserId,
  updateUserSettingsByUserId,
} from "$lib/server/settings/service";

export const getUserSettings = query(async () => {
  const { id: userId } = getAuthenticatedUserOrThrow();
  return getUserSettingsByUserId(userId);
});

export const updateUserSettings = command(
  v.object({
    defaultInputMode: v.optional(v.picklist(["text", "handwriting"])),
    defaultHighlighting: v.optional(v.picklist(["text", "tex", "typst"])),
  }),
  async (input) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await updateUserSettingsByUserId(userId, input);
  },
);
