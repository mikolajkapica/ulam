import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import {
  DEFAULT_HIGHLIGHTING_MODE,
  DEFAULT_INPUT_MODE,
  type DefaultHighlightingMode,
  type DefaultInputMode,
} from "$lib/domain";
import { user } from "./auth";

export const userSettings = sqliteTable("user_settings", {
  userId: text("userId")
    .primaryKey()
    .references(() => user.id),
  defaultInputMode: text("defaultInputMode")
    .$type<DefaultInputMode>()
    .notNull()
    .default(DEFAULT_INPUT_MODE.TEXT),
  defaultHighlighting: text("defaultHighlighting")
    .$type<DefaultHighlightingMode>()
    .notNull()
    .default(DEFAULT_HIGHLIGHTING_MODE.TEXT),
});
export type UserSettings = typeof userSettings.$inferSelect;
export type NewUserSettings = typeof userSettings.$inferInsert;
