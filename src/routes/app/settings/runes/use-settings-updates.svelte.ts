import * as v from "valibot";
import { toast } from "svelte-sonner";
import {
  getUserSettings,
  updateUserSettings,
} from "$lib/features/settings/api.remote";

const defaultInputModeSchema = v.picklist(["text", "handwriting"]);
const defaultHighlightingSchema = v.picklist(["text", "tex", "typst"]);

export function useSettingsUpdates() {
  async function updateDefaultInputMode(value: string) {
    const parsed = v.safeParse(defaultInputModeSchema, value);
    if (!parsed.success) {
      toast("Invalid input mode.");
      return;
    }

    try {
      await updateUserSettings({
        defaultInputMode: parsed.output,
      }).updates(getUserSettings());
    } catch (error) {
      console.error("Failed to save setting defaultInputMode:", error);
      toast("Couldn't save settings. Please try again.");
    }
  }

  async function updateDefaultHighlighting(value: string) {
    const parsed = v.safeParse(defaultHighlightingSchema, value);
    if (!parsed.success) {
      toast("Invalid highlighting mode.");
      return;
    }

    try {
      await updateUserSettings({
        defaultHighlighting: parsed.output,
      }).updates(getUserSettings());
    } catch (error) {
      console.error("Failed to save setting defaultHighlighting:", error);
      toast("Couldn't save settings. Please try again.");
    }
  }

  return {
    updateDefaultInputMode,
    updateDefaultHighlighting,
  };
}
