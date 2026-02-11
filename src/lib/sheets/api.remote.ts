import * as v from "valibot";
import { query, command } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import { eq, and, isNull, desc } from "drizzle-orm";
import { slugify } from "$lib/utils";

export const createSheet = command(
  v.object({
    id: v.string(),
    name: v.string(),
    collectionId: v.nullable(v.string()),
    createdAt: v.number(),
  }),
  async ({ id, name, collectionId, createdAt }) => {
    const db = getDb();

    // Check for duplicate sheet names within collection
    const existing = await db
      .select()
      .from(schema.sheets)
      .where(
        and(
          collectionId
            ? eq(schema.sheets.collectionId, collectionId)
            : isNull(schema.sheets.collectionId),
          eq(schema.sheets.name, name),
        ),
      );
    if (existing.length > 0) {
      throw new Error(
        `Sheet "${name}" already exists in the ${collectionId ? `collection ${collectionId}` : "standalone sheets"}`,
      );
    }

    // Insert new sheet
    await db
      .insert(schema.sheets)
      .values({ id, name, slug: slugify(name), collectionId, createdAt });

    // Refresh queries
    if (collectionId) {
      getSheetsByCollectionId(collectionId).refresh();
    } else {
      getStandaloneSheets().refresh();
    }
  },
);

export const getSheetById = query(v.string(), async (id) => {
  const db = getDb();
  const results = await db
    .select()
    .from(schema.sheets)
    .where(eq(schema.sheets.id, id));

  if (results.length > 1) {
    throw new Error(`Multiple sheets found with id ${id}`);
  }

  return results[0] ?? null;
});

export const getStandaloneSheets = query(async () => {
  const db = getDb();
  return await db
    .select({
      id: schema.sheets.id,
      name: schema.sheets.name,
      slug: schema.sheets.slug,
      collectionId: schema.sheets.collectionId,
      createdAt: schema.sheets.createdAt,
    })
    .from(schema.sheets)
    .where(isNull(schema.sheets.collectionId))
    .groupBy(schema.sheets.id)
    .orderBy(desc(schema.sheets.createdAt));
});

export const getSheetsByCollectionId = query(
  v.nullable(v.string()),
  async (collectionId) => {
    const db = getDb();
    return await db
      .select({
        id: schema.sheets.id,
        name: schema.sheets.name,
        slug: schema.sheets.slug,
        collectionId: schema.sheets.collectionId,
        createdAt: schema.sheets.createdAt,
      })
      .from(schema.sheets)
      .where(
        collectionId === null
          ? isNull(schema.sheets.collectionId)
          : eq(schema.sheets.collectionId, collectionId),
      )
      .groupBy(schema.sheets.id)
      .orderBy(desc(schema.sheets.createdAt));
  },
);

export const getSheetBySlug = query(
  v.object({ collectionId: v.nullable(v.string()), sheetSlug: v.string() }),
  async ({ collectionId, sheetSlug }) => {
    const db = getDb();
    const results = await db
      .select()
      .from(schema.sheets)
      .where(
        and(
          collectionId === null
            ? isNull(schema.sheets.collectionId)
            : eq(schema.sheets.collectionId, collectionId),
          eq(schema.sheets.slug, sheetSlug),
        ),
      );
    return results[0] ?? null;
  },
);

export const updateSheet = command(
  v.object({
    id: v.string(),
    oldCollectionId: v.nullable(v.string()),
    newCollectionId: v.optional(v.nullable(v.string())),
    newName: v.optional(v.string()),
  }),
  async ({ id, newName, oldCollectionId, newCollectionId }) => {
    const db = getDb();

    const collectionIdAfterUpdate =
      newCollectionId !== undefined ? newCollectionId : oldCollectionId;

    // Enforce unique sheet names within the collection
    if (newName) {
      const existing = await db
        .select()
        .from(schema.sheets)
        .where(
          and(
            collectionIdAfterUpdate !== null
              ? eq(schema.sheets.collectionId, collectionIdAfterUpdate)
              : isNull(schema.sheets.collectionId),
            eq(schema.sheets.name, newName),
          ),
        );
      if (existing.length > 0 && existing[0].id !== id) {
        throw new Error(
          `Sheet "${newName}" already exists in the ${collectionIdAfterUpdate ? `collection ${collectionIdAfterUpdate}` : "standalone sheets"}`,
        );
      }
    }

    const patch: Record<string, unknown> = {};
    if (newName !== undefined) {
      patch.name = newName;
      patch.slug = slugify(newName);
    }
    if (newCollectionId !== undefined) {
      patch.collectionId = newCollectionId;
    }

    // Run
    if (Object.keys(patch).length > 0) {
      await db.update(schema.sheets).set(patch).where(eq(schema.sheets.id, id));
    }

    // Refresh queries
    if (oldCollectionId === null || newCollectionId === null) {
      getStandaloneSheets().refresh();
    }
    if (oldCollectionId !== null) {
      getSheetsByCollectionId(oldCollectionId).refresh();
    }
    if (newCollectionId !== undefined && newCollectionId !== null) {
      getSheetsByCollectionId(newCollectionId).refresh();
    }
  },
);

export const deleteSheet = command(
  v.object({
    id: v.string(),
    collectionId: v.optional(v.nullable(v.string())),
  }),
  async ({ id, collectionId }) => {
    const db = getDb();

    // Delete all problems first
    await db.delete(schema.problems).where(eq(schema.problems.sheetId, id));

    // Then delete the sheet
    await db.delete(schema.sheets).where(eq(schema.sheets.id, id));

    // Refresh queries
    if (collectionId) {
      getSheetsByCollectionId(collectionId).refresh();
    } else {
      getStandaloneSheets().refresh();
    }
  },
);
