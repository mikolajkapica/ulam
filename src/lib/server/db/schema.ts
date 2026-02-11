import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const collections = sqliteTable("collections", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  colorHue: integer("colorHue").notNull(),
  createdAt: integer("createdAt").notNull(),
});

export const sheets = sqliteTable("sheets", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  collectionId: text("collectionId").references(() => collections.id),
  createdAt: integer("createdAt").notNull(),
});

export const problems = sqliteTable("problems", {
  id: text("id").primaryKey(),
  sheetId: text("sheetId")
    .notNull()
    .references(() => sheets.id),
  statement: text("statement").notNull(),
  state: text("state").notNull().default("normal"),
  userSolution: text("userSolution"),
  agentSolution: text("agentSolution"),
  hintSteps: text("hintSteps"),
  createdAt: integer("createdAt").notNull(),
});

export type Collection = typeof collections.$inferSelect;
export type Sheet = typeof sheets.$inferSelect;
export type Problem = typeof problems.$inferSelect;
export type NewCollection = typeof collections.$inferInsert;
export type NewSheet = typeof sheets.$inferInsert;
export type NewProblem = typeof problems.$inferInsert;
