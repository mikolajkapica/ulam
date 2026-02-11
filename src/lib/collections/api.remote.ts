import * as v from "valibot";
import { query, command } from "$app/server";
import { getDb, schema, eq, desc, sql } from "$lib/server/db";

export const getCollections = query(async () => {
  const db = getDb();
  return await db
    .select({
      id: schema.collections.id,
      name: schema.collections.name,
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

export const createCollection = command(
  v.object({
    id: v.string(),
    name: v.string(),
    colorHue: v.number(),
    createdAt: v.number(),
  }),
  async (input) => {
    const db = getDb();
    await db.insert(schema.collections).values(input);
    getCollections().refresh();
  },
);

export const updateCollection = command(
  v.object({
    id: v.string(),
    name: v.optional(v.string()),
    colorHue: v.optional(v.number()),
  }),
  async ({ id, name, colorHue }) => {
    const db = getDb();
    const updates: Record<string, string | number> = {};
    if (name) updates.name = name;
    if (colorHue !== undefined) updates.colorHue = colorHue;

    if (Object.keys(updates).length > 0) {
      await db
        .update(schema.collections)
        .set(updates)
        .where(eq(schema.collections.id, id));
    }

    getCollections().refresh();
  },
);

export const deleteCollection = command(
  v.object({ id: v.string() }),
  async ({ id }) => {
    const db = getDb();

    // Get all sheets in this collection
    const sheetsInCollection = await db
      .select({ id: schema.sheets.id })
      .from(schema.sheets)
      .where(eq(schema.sheets.collectionId, id));

    // Delete problems for each sheet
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

export const getCollectionByName = query(v.string(), async (name) => {
  const db = getDb();
  const results = await db
    .select()
    .from(schema.collections)
    .where(eq(schema.collections.name, name));
  return results[0] ?? null;
});

export const getCollectionById = query(v.string(), async (id) => {
  const db = getDb();
  const results = await db
    .select()
    .from(schema.collections)
    .where(eq(schema.collections.id, id));
  return results[0] ?? null;
});
