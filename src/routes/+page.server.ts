import { getDb, schema, isNull, desc, sql, eq } from "$lib/server/db";
import { getCollections } from "$lib/collections/api.remote";

export async function load() {
  const db = getDb();
  const [sheets, collections] = await Promise.all([
    db
      .select({
        id: schema.sheets.id,
        name: schema.sheets.name,
        collectionId: schema.sheets.collectionId,
        createdAt: schema.sheets.createdAt,
        problemCount: sql<number>`count(${schema.problems.id})`,
      })
      .from(schema.sheets)
      .leftJoin(schema.problems, eq(schema.sheets.id, schema.problems.sheetId))
      .where(isNull(schema.sheets.collectionId))
      .groupBy(schema.sheets.id)
      .orderBy(desc(schema.sheets.createdAt)),
    getCollections(),
  ]);

  return { sheets, collections };
}
