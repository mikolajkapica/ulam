import { getDb, schema } from "$lib/server/db";
import { eq } from "drizzle-orm";
import { getDefaultUserSettings } from "$lib/features/settings/shared/defaults";
import type { UpdateUserSettingsInput } from "$lib/features/settings/server/types";

function buildSettingsPatch(input: UpdateUserSettingsInput) {
  const patch: UpdateUserSettingsInput = {};

  if (input.defaultInputMode !== undefined) {
    patch.defaultInputMode = input.defaultInputMode;
  }

  if (input.defaultHighlighting !== undefined) {
    patch.defaultHighlighting = input.defaultHighlighting;
  }

  return patch;
}

export async function updateUserSettingsByUserId(
  userId: string,
  input: UpdateUserSettingsInput,
  db = getDb(),
) {
  const patch = buildSettingsPatch(input);
  if (Object.keys(patch).length === 0) {
    return;
  }

  await db
    .insert(schema.userSettings)
    .values({ userId, ...patch })
    .onConflictDoUpdate({
      target: schema.userSettings.userId,
      set: patch,
    });
}

export async function getUserSettingsByUserId(userId: string, db = getDb()) {
  return (
    (await db
      .select()
      .from(schema.userSettings)
      .where(eq(schema.userSettings.userId, userId))
      .get()) ?? null
  );
}

export async function getOrDefaultUserSettingsByUserId(
  userId: string,
  db = getDb(),
) {
  return (await getUserSettingsByUserId(userId, db)) ??
    getDefaultUserSettings(userId);
}
