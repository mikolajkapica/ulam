import * as v from "valibot";
import { command, query } from "$app/server";
import { error } from "@sveltejs/kit";
import {
  DEFAULT_HIGHLIGHTING_MODE,
  DEFAULT_INPUT_MODE,
  type DefaultHighlightingMode,
  type DefaultInputMode,
} from "$lib/features/settings/settings-modes";
import { getUser } from "$lib/server/context";
import {
  getUserSettingsByUserId,
  updateUserSettingsByUserId,
} from "$lib/server/settings/service";

const defaultInputModeValues = Object.values(DEFAULT_INPUT_MODE) as [
  DefaultInputMode,
  ...DefaultInputMode[],
];
const defaultHighlightingModeValues = Object.values(DEFAULT_HIGHLIGHTING_MODE) as [
  DefaultHighlightingMode,
  ...DefaultHighlightingMode[],
];

export const getUserSettings = query(async () => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return getUserSettingsByUserId(user.id);
});

export const updateUserSettings = command(
  v.object({
    defaultInputMode: v.optional(v.picklist(defaultInputModeValues)),
    defaultHighlighting: v.optional(v.picklist(defaultHighlightingModeValues)),
  }),
  async (input) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateUserSettingsByUserId(user.id, input);
  },
);

