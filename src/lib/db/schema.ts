import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const sheets = sqliteTable("sheets", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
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

export type Sheet = typeof sheets.$inferSelect;
export type Problem = typeof problems.$inferSelect;
export type NewSheet = typeof sheets.$inferInsert;
export type NewProblem = typeof problems.$inferInsert;
