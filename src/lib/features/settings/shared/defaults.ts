import {
  DEFAULT_HIGHLIGHTING_MODE,
  DEFAULT_INPUT_MODE,
} from "$lib/domain";
import type {
  UpdateUserSettingsInput,
  UserSettingsRecord,
  UserSettingsValues,
} from "$lib/features/settings/shared/types";
import { pickDefined } from "$lib/features/settings/shared/patch";

export const DEFAULT_USER_SETTINGS_VALUES: UserSettingsValues = {
  defaultInputMode: DEFAULT_INPUT_MODE.TEXT,
  defaultHighlighting: DEFAULT_HIGHLIGHTING_MODE.TEXT,
};

export function getDefaultUserSettings(userId: string): UserSettingsRecord {
  return {
    userId,
    ...DEFAULT_USER_SETTINGS_VALUES,
  };
}

export function mergeUserSettings(
  existing: UserSettingsRecord,
  patch: UpdateUserSettingsInput,
): UserSettingsRecord {
  const definedPatch = pickDefined(patch);

  return {
    ...existing,
    ...definedPatch,
  };
}
