import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import {
  SUBMISSION_MODE,
  type ProblemState,
  type SheetState,
  type SubmissionMode,
} from "$lib/domain";
import { user } from "./auth";

export type ProblemOcrImage = {
  id: string;
  ocrId: string;
  pageIndex: number;
  indexOnPage: number;
  r2Key: string;
  mimeType: string;
  annotation: string | null;
  topLeftX: number | null;
  topLeftY: number | null;
  bottomRightX: number | null;
  bottomRightY: number | null;
};

export type ProblemStatementStructure = {
  ocrProvider: "mistral";
  ocrModel: string | null;
  rawText: string;
  images: ProblemOcrImage[];
  sourceUploadId: string;
  sourceMimeType: string;
  warnings: string[];
  sharedIntro?: string;
  sharedOutro?: string;
  subparts?: Array<{
    label: string;
    statement: string;
  }>;
};

export const collections = sqliteTable(
  "collections",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id),
    name: text("name").notNull(),
    path: text("path").notNull(),
    colorHue: integer("colorHue").notNull(),
    createdAt: integer("createdAt").notNull(),
  },
  (table) => [
    index("collections_userId_idx").on(table.userId),
    uniqueIndex("collections_userId_path_unique").on(table.userId, table.path),
  ],
);
export type Collection = typeof collections.$inferSelect;
export type NewCollection = typeof collections.$inferInsert;

export const sheets = sqliteTable(
  "sheets",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    collectionId: text("collectionId").references(() => collections.id),
    state: text("state").$type<SheetState>().notNull(),
    errorMessage: text("errorMessage"),
    createdAt: integer("createdAt").notNull(),
  },
  (table) => [
    index("sheets_userId_idx").on(table.userId),
    index("sheets_userId_collectionId_idx").on(
      table.userId,
      table.collectionId,
    ),
  ],
);
export type Sheet = typeof sheets.$inferSelect;
export type NewSheet = typeof sheets.$inferInsert;

export const problems = sqliteTable(
  "problems",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id),
    sheetId: text("sheetId")
      .notNull()
      .references(() => sheets.id),
    sourceUploadId: text("sourceUploadId").references(() => uploads.id),
    sourceFileName: text("sourceFileName").notNull(),
    exerciseKey: text("exerciseKey"),
    orderIndex: integer("orderIndex").notNull().default(0),
    statement: text("statement").notNull(),
    statementStructure: text("statementStructure", { mode: "json" }).$type<
      ProblemStatementStructure
    >(),
    state: text("state").$type<ProblemState>().notNull(),
    errorMessage: text("errorMessage"),
    userSolution: text("userSolution"),
    userDrawing: text("userDrawing", { mode: "json" }),
    lastInputMode: text("lastInputMode")
      .$type<SubmissionMode>()
      .notNull()
      .default(SUBMISSION_MODE.TEXT),
    drawingBoardHeight: integer("drawingBoardHeight"),
    agentSolution: text("agentSolution"),
    hintSteps: text("hintSteps", { mode: "json" }).$type<string[]>(),
    createdAt: integer("createdAt").notNull(),
  },
  (table) => [
    index("problems_userId_idx").on(table.userId),
    index("problems_userId_sheetId_idx").on(table.userId, table.sheetId),
    index("problems_userId_sheetId_orderIndex_idx").on(
      table.userId,
      table.sheetId,
      table.orderIndex,
    ),
  ],
);
export type Problem = typeof problems.$inferSelect;
export type NewProblem = typeof problems.$inferInsert;

export const uploads = sqliteTable(
  "uploads",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id),
    sheetId: text("sheetId")
      .notNull()
      .references(() => sheets.id),
    mimeType: text("mimeType").notNull(),
    fileName: text("fileName").notNull(),
    r2Key: text("r2Key").notNull(),
    retryCount: integer("retryCount").notNull().default(0),
    createdAt: integer("createdAt").notNull(),
  },
  (table) => [
    index("uploads_userId_idx").on(table.userId),
    index("uploads_userId_sheetId_idx").on(table.userId, table.sheetId),
  ],
);
export type Upload = typeof uploads.$inferSelect;
export type NewUpload = typeof uploads.$inferInsert;
