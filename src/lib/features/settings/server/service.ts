import { getDb, schema, type AppDbExecutor } from "$lib/server/db";
import { eq } from "drizzle-orm";
import { getDefaultUserSettings } from "$lib/features/settings/shared/defaults";
import {
  hasChanges,
  pickDefined,
} from "$lib/features/settings/shared/patch";
import type {
  UpdateUserSettingsInput,
  UserSettingsRecord,
} from "$lib/features/settings/shared/types";

export async function updateUserSettingsByUserId(
  userId: string,
  input: UpdateUserSettingsInput,
  db: AppDbExecutor = getDb(),
) {
  const patch = pickDefined(input);
  if (!hasChanges(patch)) {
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

export async function getUserSettingsByUserId(
  userId: string,
  db: AppDbExecutor = getDb(),
): Promise<UserSettingsRecord | null> {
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
  db: AppDbExecutor = getDb(),
): Promise<UserSettingsRecord> {
  return (await getUserSettingsByUserId(userId, db)) ??
    getDefaultUserSettings(userId);
}
