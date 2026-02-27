import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const DEFAULT_INPUT_MODE = {
  TEXT: "text",
  HANDWRITING: "handwriting",
} as const;

export type DefaultInputMode =
  (typeof DEFAULT_INPUT_MODE)[keyof typeof DEFAULT_INPUT_MODE];

export const DEFAULT_HIGHLIGHTING_MODE = {
  TEXT: "text",
  TEX: "tex",
  TYPST: "typst",
} as const;

export type DefaultHighlightingMode =
  (typeof DEFAULT_HIGHLIGHTING_MODE)[keyof typeof DEFAULT_HIGHLIGHTING_MODE];

export const PROBLEM_STATE = {
  PENDING: "pending",
  PROCESSING: "processing",
  SOLVING: "solving",
  SOLVED: "solved",
  FAILED: "failed",
} as const;

export type ProblemState = (typeof PROBLEM_STATE)[keyof typeof PROBLEM_STATE];

export const SHEET_STATE = {
  PROCESSING: "processing",
  READY: "ready",
  FAILED: "failed",
} as const;

export type SheetState = (typeof SHEET_STATE)[keyof typeof SHEET_STATE];

export const SUBMISSION_MODE = {
  TEXT: "text",
  DRAW: "draw",
} as const;

export type SubmissionMode =
  (typeof SUBMISSION_MODE)[keyof typeof SUBMISSION_MODE];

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
    statement: text("statement").notNull(),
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

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("emailVerified", { mode: "boolean" }).notNull(),
  image: text("image"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});
export type User = typeof user.$inferSelect;
export type NewUser = typeof user.$inferInsert;

export const subscription = sqliteTable("subscription", {
  id: text("id").primaryKey(),
  userId: text("userId")
    .notNull()
    .unique()
    .references(() => user.id),
  stripeCustomerId: text("stripeCustomerId").notNull().unique(),
  stripeSubscriptionId: text("stripeSubscriptionId").unique(),
  stripePriceId: text("stripePriceId"),
  status: text("status").notNull(),
  currentPeriodEnd: integer("currentPeriodEnd"),
  cancelAtPeriodEnd: integer("cancelAtPeriodEnd", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: integer("createdAt").notNull(),
  updatedAt: integer("updatedAt").notNull(),
});
export type Subscription = typeof subscription.$inferSelect;
export type NewSubscription = typeof subscription.$inferInsert;

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => user.id),
  token: text("token").notNull().unique(),
  expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});
export type Session = typeof session.$inferSelect;
export type NewSession = typeof session.$inferInsert;

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => user.id),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  accessTokenExpiresAt: integer("accessTokenExpiresAt", {
    mode: "timestamp_ms",
  }),
  refreshTokenExpiresAt: integer("refreshTokenExpiresAt", {
    mode: "timestamp_ms",
  }),
  scope: text("scope"),
  idToken: text("idToken"),
  password: text("password"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});
export type Account = typeof account.$inferSelect;
export type NewAccount = typeof account.$inferInsert;

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});
export type Verification = typeof verification.$inferSelect;
export type NewVerification = typeof verification.$inferInsert;
