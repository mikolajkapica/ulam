import type {
  DefaultHighlightingMode,
  DefaultInputMode,
} from "$lib/domain";

export type UpdateUserSettingsInput = {
  defaultInputMode?: DefaultInputMode;
  defaultHighlighting?: DefaultHighlightingMode;
};
