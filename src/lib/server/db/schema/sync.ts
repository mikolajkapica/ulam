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

export const replicacheClients = sqliteTable(
  "replicache_clients",
  {
    userId: text("userId")
      .notNull()
      .references(() => user.id),
    clientId: text("clientId").notNull(),
    lastMutationId: integer("lastMutationId").notNull().default(0),
    updatedAt: integer("updatedAt").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.clientId],
      name: "replicache_clients_pk",
    }),
    index("replicache_clients_userId_idx").on(table.userId),
  ],
);

export type ReplicacheClient = typeof replicacheClients.$inferSelect;
export type NewReplicacheClient = typeof replicacheClients.$inferInsert;
