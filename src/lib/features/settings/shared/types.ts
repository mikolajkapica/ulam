import type {
  DefaultHighlightingMode,
  DefaultInputMode,
} from "$lib/domain";

export type UserSettingsValues = {
  defaultInputMode: DefaultInputMode;
  defaultHighlighting: DefaultHighlightingMode;
};

export type UserSettingsRecord = UserSettingsValues & {
  userId: string;
};

export type UpdateUserSettingsInput = Partial<UserSettingsValues>;
