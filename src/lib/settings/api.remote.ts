import * as v from "valibot";
import { getRequestEvent, query, command } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import { error } from "@sveltejs/kit";
import { eq } from "drizzle-orm";

const DEFAULT_SETTINGS = {
  themeMode: "system",
  colorTheme: "neutral",
  font: "instrument-sans",
  defaultInputMode: "text",
  defaultHighlighting: "text",
} as const;

function getAuthenticatedUserIdOrThrow() {
  const event = getRequestEvent();
  const userId = event.locals.user?.id;

  if (typeof userId !== "string" || userId.length === 0) {
    throw error(401, "Authentication required");
  }

  return userId;
}

export const getUserSettings = query(async () => {
  const userId = getAuthenticatedUserIdOrThrow();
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
});

export const updateUserSettings = command(
  v.object({
    themeMode: v.optional(v.picklist(["system", "light", "dark"])),
    colorTheme: v.optional(
      v.picklist(["neutral", "blue", "green", "purple", "orange"]),
    ),
    font: v.optional(
      v.picklist(["instrument-sans", "inter", "system", "serif"]),
    ),
    defaultInputMode: v.optional(v.picklist(["text", "handwriting"])),
    defaultHighlighting: v.optional(v.picklist(["text", "tex", "typst"])),
  }),
  async (input) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();

    await db
      .insert(schema.userSettings)
      .values({ userId, ...input })
      .onConflictDoUpdate({
        target: schema.userSettings.userId,
        set: input,
      });
  },
);
