import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const collections = sqliteTable(
  "collections",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => users.id),
    name: text("name").notNull(),
    path: text("path").notNull(),
    colorHue: integer("colorHue").notNull(),
    createdAt: integer("createdAt").notNull(),
  },
  (table) => ({
    userIdIdx: index("collections_userId_idx").on(table.userId),
    userPathUnique: uniqueIndex("collections_userId_path_unique").on(
      table.userId,
      table.path,
    ),
  }),
);
export type Collection = typeof collections.$inferSelect;
export type NewCollection = typeof collections.$inferInsert;

export const sheets = sqliteTable(
  "sheets",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => users.id),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    collectionId: text("collectionId").references(() => collections.id),
    state: text("state").notNull(),
    errorMessage: text("errorMessage"),
    createdAt: integer("createdAt").notNull(),
  },
  (table) => ({
    userIdIdx: index("sheets_userId_idx").on(table.userId),
    userCollectionIdx: index("sheets_userId_collectionId_idx").on(
      table.userId,
      table.collectionId,
    ),
  }),
);
export type Sheet = typeof sheets.$inferSelect;
export type NewSheet = typeof sheets.$inferInsert;

export const problems = sqliteTable(
  "problems",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => users.id),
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
    lastInputMode: text("lastInputMode").notNull().default("text"),
    drawingBoardHeight: integer("drawingBoardHeight"),
    agentSolution: text("agentSolution"),
    hintSteps: text("hintSteps", { mode: "json" }).$type<string[]>(),
    createdAt: integer("createdAt").notNull(),
  },
  (table) => ({
    userIdIdx: index("problems_userId_idx").on(table.userId),
    userSheetIdx: index("problems_userId_sheetId_idx").on(
      table.userId,
      table.sheetId,
    ),
  }),
);
export type Problem = typeof problems.$inferSelect;
export type NewProblem = typeof problems.$inferInsert;

export const uploads = sqliteTable(
  "uploads",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => users.id),
    sheetId: text("sheetId")
      .notNull()
      .references(() => sheets.id),
    mimeType: text("mimeType").notNull(),
    fileName: text("fileName"),
    r2Key: text("r2Key").notNull(),
    retryCount: integer("retryCount").notNull().default(0),
    createdAt: integer("createdAt").notNull(),
  },
  (table) => ({
    userIdIdx: index("uploads_userId_idx").on(table.userId),
    userSheetIdx: index("uploads_userId_sheetId_idx").on(
      table.userId,
      table.sheetId,
    ),
  }),
);
export type Upload = typeof uploads.$inferSelect;
export type NewUpload = typeof uploads.$inferInsert;

export const userSettings = sqliteTable("user_settings", {
  userId: text("userId")
    .primaryKey()
    .references(() => users.id),
  themeMode: text("themeMode").notNull().default("system"),
  colorTheme: text("colorTheme").notNull().default("neutral"),
  font: text("font").notNull().default("instrument-sans"),
  defaultInputMode: text("defaultInputMode").notNull().default("text"),
  defaultHighlighting: text("defaultHighlighting").notNull().default("text"),
});
export type UserSettings = typeof userSettings.$inferSelect;
export type NewUserSettings = typeof userSettings.$inferInsert;

export const users = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("emailVerified", { mode: "boolean" }).notNull(),
  image: text("image"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export const subscriptions = sqliteTable("subscription", {
  id: text("id").primaryKey(),
  userId: text("userId")
    .notNull()
    .unique()
    .references(() => users.id),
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
export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;

export const sessions = sqliteTable("session", {
  id: text("id").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id),
  token: text("token").notNull().unique(),
  expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;

export const accounts = sqliteTable("account", {
  id: text("id").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id),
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
export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;

export const verifications = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});
export type Verification = typeof verifications.$inferSelect;
export type NewVerification = typeof verifications.$inferInsert;
