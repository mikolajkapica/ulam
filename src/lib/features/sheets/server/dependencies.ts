import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema, type AppDbExecutor } from "$lib/server/db";

export async function deleteSheetDependenciesForUser(input: {
  userId: string;
  sheetIds: string[];
}, db: AppDbExecutor = getDb()) {
  if (input.sheetIds.length === 0) {
    return;
  }

  await db
    .delete(schema.problems)
    .where(
      and(
        inArray(schema.problems.sheetId, input.sheetIds),
        eq(schema.problems.userId, input.userId),
      ),
    );

  await db
    .delete(schema.uploads)
    .where(
      and(
        inArray(schema.uploads.sheetId, input.sheetIds),
        eq(schema.uploads.userId, input.userId),
      ),
    );
}
