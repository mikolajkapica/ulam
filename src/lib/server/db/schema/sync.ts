import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { user } from "./auth";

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
