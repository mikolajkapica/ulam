import { eq } from "drizzle-orm";
import {
  DEFAULT_HIGHLIGHTING_MODE,
  DEFAULT_INPUT_MODE,
  type DefaultHighlightingMode,
  type DefaultInputMode,
} from "$lib/domain";
import { getDb, schema } from "$lib/server/db";

export async function getUserSettingsByUserId(userId: string) {
  const db = getDb();
  const row = await db
    .select()
    .from(schema.userSettings)
    .where(eq(schema.userSettings.userId, userId))
    .get();

  if (!row) {
    return {
      userId,
      defaultInputMode: DEFAULT_INPUT_MODE.TEXT,
      defaultHighlighting: DEFAULT_HIGHLIGHTING_MODE.TEXT,
    };
  }

  return row;
}

export async function updateUserSettingsByUserId(
  userId: string,
  input: {
    defaultInputMode?: DefaultInputMode;
    defaultHighlighting?: DefaultHighlightingMode;
  },
) {
  const db = getDb();
  await db
    .insert(schema.userSettings)
    .values({ userId, ...input })
    .onConflictDoUpdate({
      target: schema.userSettings.userId,
      set: input,
    });
}
