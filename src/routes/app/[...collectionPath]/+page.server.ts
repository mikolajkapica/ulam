import { error } from "@sveltejs/kit";
import { getDb, schema } from "$lib/server/db";
import { eq } from "drizzle-orm";
import { directDescendantsWhere } from "$lib/server/db/predicates";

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

  const [sheets, childCollections] = await Promise.all([
    db
      .select()
      .from(schema.sheets)
      .where(eq(schema.sheets.collectionId, collection.id)),
    db
      .select()
      .from(schema.collections)
      .where(directDescendantsWhere(collectionPath))
      .orderBy(schema.collections.path),
  ]);

  return {
    collection,
    sheets,
    childCollections,
    collectionPath,
  };
};
