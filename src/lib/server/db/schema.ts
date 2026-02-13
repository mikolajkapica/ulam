import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const collections = sqliteTable("collections", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  path: text("path").notNull(),
  colorHue: integer("colorHue").notNull(),
  createdAt: integer("createdAt").notNull(),
});
export type Collection = typeof collections.$inferSelect;
export type NewCollection = typeof collections.$inferInsert;

export const sheets = sqliteTable("sheets", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  collectionId: text("collectionId").references(() => collections.id),
  state: text("state").notNull(),
  errorMessage: text("errorMessage"),
  createdAt: integer("createdAt").notNull(),
});
export type Sheet = typeof sheets.$inferSelect;
export type NewSheet = typeof sheets.$inferInsert;

export const problems = sqliteTable("problems", {
  id: text("id").primaryKey(),
  sheetId: text("sheetId")
    .notNull()
    .references(() => sheets.id),
  statement: text("statement").notNull(),
  state: text("state").notNull(),
  errorMessage: text("errorMessage"),
  userSolution: text("userSolution"),
  agentSolution: text("agentSolution"),
  hintSteps: text("hintSteps"),
  createdAt: integer("createdAt").notNull(),
});
export type Problem = typeof problems.$inferSelect;
export type NewProblem = typeof problems.$inferInsert;
