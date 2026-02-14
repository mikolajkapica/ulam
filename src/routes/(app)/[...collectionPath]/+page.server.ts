import { error } from "@sveltejs/kit";
import { getDb, schema } from "$lib/server/db";
import { eq, sql } from "drizzle-orm";

export const load = async ({ params }) => {
  const collectionPath = params.collectionPath;

  if (!collectionPath) {
    throw error(404, "Not found");
  }

  const db = getDb();

  const collection = await db
    .select()
    .from(schema.collections)
    .where(eq(schema.collections.path, collectionPath))
    .get();

  if (!collection) {
    throw error(404, "Not found");
  }

  const parentSlashes = (collectionPath.match(/\//g) || []).length;
  const likePattern = collectionPath === "" ? "%" : `${collectionPath}/%`;
  const targetSlashCount = collectionPath === "" ? 0 : parentSlashes + 1;

  const [sheets, childCollections] = await Promise.all([
    db
      .select()
      .from(schema.sheets)
      .where(eq(schema.sheets.collectionId, collection.id)),
    db
      .select()
      .from(schema.collections)
      .where(
        sql`${schema.collections.path} LIKE ${likePattern}
        AND (length(${schema.collections.path}) - length(replace(${schema.collections.path}, '/', ''))) = ${targetSlashCount}
        AND ${schema.collections.path} != ${collectionPath}`,
      )
      .orderBy(sql`${schema.collections.path}`),
  ]);

  return {
    collection,
    sheets,
    childCollections,
    collectionPath,
  };
};
