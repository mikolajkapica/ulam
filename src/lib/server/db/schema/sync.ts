import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { user } from "./auth";

export const appliedMutations = sqliteTable(
  "applied_mutations",
  {
    userId: text("userId")
      .notNull()
      .references(() => user.id),
    deviceId: text("deviceId").notNull(),
    mutationId: text("mutationId").notNull(),
    appliedAt: integer("appliedAt").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.deviceId, table.mutationId],
      name: "applied_mutations_pk",
    }),
    index("applied_mutations_userId_idx").on(table.userId),
  ],
);
export type AppliedMutation = typeof appliedMutations.$inferSelect;
export type NewAppliedMutation = typeof appliedMutations.$inferInsert;
