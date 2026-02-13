import * as v from "valibot";
import { query, command } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import type { Sheet } from "$lib/server/db/schema";
import { and, eq, sql, desc } from "drizzle-orm";
import { slugify } from "$lib/utils";

export const createCollection = command(
  v.object({
    name: v.string(),
    parentPath: v.string(),
    colorHue: v.number(),
    createdAt: v.number(),
  }),
  async (input) => {
    const db = getDb();
    const id = crypto.randomUUID();
    const slug = slugify(input.name);
    await db.insert(schema.collections).values({
      id,
      name: input.name,
      path: `${input.parentPath}/${slug}`,
      colorHue: input.colorHue,
      createdAt: input.createdAt,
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
      path: schema.collections.path,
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

export const getCollectionByPath = query(v.string(), async (path) => {
  const db = getDb();
  const collection = await db
    .select()
    .from(schema.collections)
    .where(eq(schema.collections.path, path))
    .get();

  if (!collection) {
    throw new Error("Collection not found");
  }

  return collection;
});

export const getDirectDescendantsOfCollection = query(
  v.object({
    collectionPath: v.string(),
  }),
  ({ collectionPath }) => {
    console.log(
      "Getting direct descendants of collection with path:",
      collectionPath,
    );
    const db = getDb();
    const parentSlashes = (collectionPath.match(/\//g) || []).length;
    const likePattern = collectionPath === "" ? "%" : `${collectionPath}/%`;
    const targetSlashCount = collectionPath === "" ? 0 : parentSlashes + 1;
    return db
      .select()
      .from(schema.collections)
      .where(
        sql`${schema.collections.path} LIKE ${likePattern}
        AND (length(${schema.collections.path}) - length(replace(${schema.collections.path}, '/', ''))) = ${targetSlashCount}`,
      )
      .orderBy(sql`${schema.collections.path}`);
  },
);

export const getSheetsInCollection = query(v.string(), (collectionId) => {
  const db = getDb();
  return db
    .select()
    .from(schema.sheets)
    .where(eq(schema.sheets.collectionId, collectionId))
    .orderBy(desc(schema.sheets.createdAt));
});

export const getSheetByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
  }),
  async ({ collectionPath, sheetSlug }): Promise<Sheet> => {
    const db = getDb();
    const sheet = await db
      .select({
        id: schema.sheets.id,
        name: schema.sheets.name,
        slug: schema.sheets.slug,
        collectionId: schema.sheets.collectionId,
        createdAt: schema.sheets.createdAt,
      })
      .from(schema.sheets)
      .leftJoin(
        schema.collections,
        eq(schema.sheets.collectionId, schema.collections.id),
      )
      .where(
        and(
          eq(schema.collections.path, collectionPath),
          eq(schema.sheets.slug, sheetSlug),
        ),
      )
      .get();

    if (!sheet) {
      throw new Error("Sheet not found");
    }

    return sheet;
  },
);

export const getCollectionByPathAndItsSheetsAndAndItsDescendants = query(
  v.string(),
  async (path) => {
    const db = getDb();
    const pathPrefix = path.slice(0, -1);
    const collectionAndDescendants = await db
      .select()
      .from(schema.collections)
      .where(sql`${schema.collections.path}::text LIKE ${pathPrefix}%`);

    const collection = collectionAndDescendants.find((c) => c.path === path)!;
    const descendants = collectionAndDescendants.filter((c) => c.path !== path);
    const sheets = await db
      .select()
      .from(schema.sheets)
      .where(eq(schema.sheets.collectionId, collection.id));

    return {
      collection,
      sheets,
      descendants,
    };
  },
);

export const updateCollection = command(
  v.object({
    id: v.string(),
    newName: v.optional(v.string()),
    newColorHue: v.optional(v.number()),
  }),
  async ({ id, newName, newColorHue }) => {
    const db = getDb();

    const collection = await db
      .select()
      .from(schema.collections)
      .where(eq(schema.collections.id, id))
      .get();

    if (!collection) {
      throw new Error("Collection not found");
    }

    const patch: Record<string, string | number> = {};
    if (newName) {
      patch.name = newName;
      patch.path = collection.path.replace(/[^/]+$/, slugify(newName));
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
    getDirectDescendantsOfCollection({
      collectionPath: collection.path.split("/").slice(0, -1).join("/"),
    }).refresh()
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
