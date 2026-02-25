import { error } from "@sveltejs/kit";
import { getDb, schema } from "$lib/server/db";
import { and, eq } from "drizzle-orm";
import { directDescendantsWhere } from "$lib/server/db/predicates";

export const load = async ({ params, locals }) => {
  const userId = locals.user?.id;
  if (typeof userId !== "string") {
    throw error(401, "Authentication required");
  }

  const collectionPath = params.collectionPath;

  if (!collectionPath) {
    throw error(404, "Not found");
  }

  const db = getDb();

  const collection = await db
    .select()
    .from(schema.collections)
    .where(
      and(
        eq(schema.collections.path, collectionPath),
        eq(schema.collections.userId, userId),
      ),
    )
    .get();

  if (!collection) {
    throw error(404, "Not found");
  }

  const [sheets, childCollections] = await Promise.all([
    db
      .select()
      .from(schema.sheets)
      .where(
        and(
          eq(schema.sheets.collectionId, collection.id),
          eq(schema.sheets.userId, userId),
        ),
      ),
    db
      .select()
      .from(schema.collections)
      .where(directDescendantsWhere(userId, collectionPath))
      .orderBy(schema.collections.path),
  ]);

  return {
    collection,
    sheets,
    childCollections,
    collectionPath,
  };
};
