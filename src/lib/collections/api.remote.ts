import * as v from "valibot";
import { query, command } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import { eq, sql, desc } from "drizzle-orm";
import { slugify } from "$lib/utils";

export const createCollection = command(
  v.object({
    name: v.string(),
    colorHue: v.number(),
    createdAt: v.number(),
  }),
  async (input) => {
    const db = getDb();
    const id = crypto.randomUUID();
    await db.insert(schema.collections).values({
      id,
      ...input,
      slug: slugify(input.name),
    });
    getCollections().refresh();
  },
);

export const getCollections = query(async () => {
  const db = getDb();
  return await db
    .select({
      id: schema.collections.id,
      name: schema.collections.name,
      slug: schema.collections.slug,
      colorHue: schema.collections.colorHue,
      createdAt: schema.collections.createdAt,
      sheetCount: sql<number>`count(distinct ${schema.sheets.id})`,
      problemCount: sql<number>`count(${schema.problems.id})`,
    })
    .from(schema.collections)
    .leftJoin(
      schema.sheets,
      eq(schema.collections.id, schema.sheets.collectionId),
    )
    .leftJoin(schema.problems, eq(schema.sheets.id, schema.problems.sheetId))
    .groupBy(schema.collections.id)
    .orderBy(desc(schema.collections.createdAt));
});

export const getCollectionBySlug = query(v.string(), async (slug) => {
  const db = getDb();
  const results = await db
    .select()
    .from(schema.collections)
    .where(eq(schema.collections.slug, slug));
  return results[0] ?? null;
});

export const updateCollection = command(
  v.object({
    id: v.string(),
    newName: v.optional(v.string()),
    newColorHue: v.optional(v.number()),
  }),
  async ({ id, newName, newColorHue }) => {
    const db = getDb();

    const patch: Record<string, string | number> = {};
    if (newName) {
      patch.name = newName;
      patch.slug = slugify(newName);
    }
    if (newColorHue !== undefined) {
      patch.colorHue = newColorHue;
    }

    if (Object.keys(patch).length > 0) {
      await db
        .update(schema.collections)
        .set(patch)
        .where(eq(schema.collections.id, id));
    }

    getCollections().refresh();
  },
);

export const deleteCollection = command(
  v.object({ id: v.string() }),
  async ({ id }) => {
    const db = getDb();

    // Get all sheets in the collection
    const sheetsInCollection = await db
      .select({ id: schema.sheets.id })
      .from(schema.sheets)
      .where(eq(schema.sheets.collectionId, id));

    // Delete all problems in those sheets
    for (const sheet of sheetsInCollection) {
      await db
        .delete(schema.problems)
        .where(eq(schema.problems.sheetId, sheet.id));
    }

    // Delete all sheets in the collection
    await db.delete(schema.sheets).where(eq(schema.sheets.collectionId, id));

    // Delete the collection itself
    await db.delete(schema.collections).where(eq(schema.collections.id, id));

    getCollections().refresh();
  },
);
