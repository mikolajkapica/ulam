import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const collections = sqliteTable("collections", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  path: text("path").notNull().unique(),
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
  sourceUploadId: text("sourceUploadId").references(() => uploads.id),
  sourceFileName: text("sourceFileName"),
  statement: text("statement").notNull(),
  state: text("state").notNull(),
  errorMessage: text("errorMessage"),
  userSolution: text("userSolution"),
  userDrawing: text("userDrawing", { mode: "json" }),
  agentSolution: text("agentSolution"),
  hintSteps: text("hintSteps", { mode: "json" }).$type<string[]>(),
  createdAt: integer("createdAt").notNull(),
});
export type Problem = typeof problems.$inferSelect;
export type NewProblem = typeof problems.$inferInsert;

export const uploads = sqliteTable("uploads", {
  id: text("id").primaryKey(),
  sheetId: text("sheetId")
    .notNull()
    .references(() => sheets.id),
  mimeType: text("mimeType").notNull(),
  fileName: text("fileName"),
  r2Key: text("r2Key").notNull(),
  retryCount: integer("retryCount").notNull().default(0),
  createdAt: integer("createdAt").notNull(),
});
export type Upload = typeof uploads.$inferSelect;
export type NewUpload = typeof uploads.$inferInsert;
