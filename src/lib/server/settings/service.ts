import { eq } from "drizzle-orm";
import { getDb, schema } from "$lib/server/db";

const DEFAULT_SETTINGS = {
  defaultInputMode: "text",
  defaultHighlighting: "text",
} as const;

export async function getUserSettingsByUserId(userId: string) {
  const db = getDb();
  const row = await db
    .select()
    .from(schema.userSettings)
    .where(eq(schema.userSettings.userId, userId))
    .get();

  if (!row) {
    return { userId, ...DEFAULT_SETTINGS };
  }

  return row;
}

export async function updateUserSettingsByUserId(
  userId: string,
  input: {
    defaultInputMode?: "text" | "handwriting";
    defaultHighlighting?: "text" | "tex" | "typst";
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
