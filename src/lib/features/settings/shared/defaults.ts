import {
  DEFAULT_HIGHLIGHTING_MODE,
  DEFAULT_INPUT_MODE,
} from "$lib/domain";

export function getDefaultUserSettings(userId: string) {
  return {
    userId,
    defaultInputMode: DEFAULT_INPUT_MODE.TEXT,
    defaultHighlighting: DEFAULT_HIGHLIGHTING_MODE.TEXT,
  };
}
