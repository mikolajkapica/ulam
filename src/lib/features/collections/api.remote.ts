import * as v from "valibot";
import { query, command } from "$app/server";
import {  getDb, schema } from "$lib/server/db";
import { ensureRootCollectionForUser } from "$lib/server/db/bootstrap";
import { directDescendantsWhere } from "$lib/server/db/predicates";
import { getAuthenticatedUserIdOrThrow } from "$lib/server/context";

import { and, eq, sql, desc, isNull, or } from "drizzle-orm";
import { slugify } from "$lib/utils";

export const createCollection = command(
  v.object({
    name: v.string(),
    parentPath: v.string(),
    colorHue: v.number(),
    createdAt: v.number(),
  }),
  async (input) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();

    if (input.parentPath) {
      const parent = await db
        .select({ id: schema.collections.id })
        .from(schema.collections)
        .where(
          and(
            eq(schema.collections.userId, userId),
            eq(schema.collections.path, input.parentPath),
          ),
        )
        .get();

      if (!parent) {
        throw new Error("Parent collection not found");
      }
    }

    const id = crypto.randomUUID();
    const slug = slugify(input.name);
    await db.insert(schema.collections).values({
      id,
      userId,
      name: input.name,
      path: input.parentPath ? `${input.parentPath}/${slug}` : slug,
      colorHue: input.colorHue,
      createdAt: input.createdAt,
    });
  },
);

export const getCollections = query(async () => {
  const userId = getAuthenticatedUserIdOrThrow();
  const db = getDb();
  return await db
    .select({
      id: schema.collections.id,
      userId: schema.collections.userId,
      name: schema.collections.name,
      path: schema.collections.path,
      colorHue: schema.collections.colorHue,
      createdAt: schema.collections.createdAt,
      sheetCount: sql<number>`count(distinct ${schema.sheets.id})`,
      problemCount: sql<number>`count(${schema.problems.id})`,
    })
    .from(schema.collections)
    .where(eq(schema.collections.userId, userId))
    .leftJoin(
      schema.sheets,
      and(
        eq(schema.collections.id, schema.sheets.collectionId),
        eq(schema.sheets.userId, userId),
      ),
    )
    .leftJoin(
      schema.problems,
      and(
        eq(schema.sheets.id, schema.problems.sheetId),
        eq(schema.problems.userId, userId),
      ),
    )
    .groupBy(schema.collections.id)
    .orderBy(desc(schema.collections.createdAt));
});

export const getCollectionByPath = query(
  v.object({
    collectionPath: v.string(),
  }),
  async ({ collectionPath }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();

    if (collectionPath === "") {
      await ensureRootCollectionForUser(userId);
    }

    const collection = await db
      .select()
      .from(schema.collections)
      .where(
        and(
          eq(schema.collections.userId, userId),
          eq(schema.collections.path, collectionPath),
        ),
      )
      .get();

    if (!collection) {
      throw new Error("Collection not found");
    }

    return collection;
  },
);

export const getDirectDescendantsOfCollection = query(
  v.object({
    collectionPath: v.string(),
  }),
  ({ collectionPath }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    return db
      .select()
      .from(schema.collections)
      .where(directDescendantsWhere(userId, collectionPath))
      .orderBy(sql`${schema.collections.path}`);
  },
);

export const getSheetByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
  }),
  async ({ collectionPath, sheetSlug }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    const collectionCondition =
      collectionPath === ""
        ? or(
            eq(schema.collections.path, collectionPath),
            isNull(schema.sheets.collectionId),
          )
        : eq(schema.collections.path, collectionPath);
    const sheet = await db
      .select({
        id: schema.sheets.id,
        userId: schema.sheets.userId,
        name: schema.sheets.name,
        slug: schema.sheets.slug,
        state: schema.sheets.state,
        errorMessage: schema.sheets.errorMessage,
        collectionId: schema.sheets.collectionId,
        createdAt: schema.sheets.createdAt,
        problemCount: sql<number>`count(${schema.problems.id})`,
      })
      .from(schema.sheets)
      .leftJoin(
        schema.collections,
        and(
          eq(schema.sheets.collectionId, schema.collections.id),
          eq(schema.collections.userId, userId),
        ),
      )
      .leftJoin(
        schema.problems,
        and(
          eq(schema.sheets.id, schema.problems.sheetId),
          eq(schema.problems.userId, userId),
        ),
      )
      .where(
        and(
          collectionCondition,
          eq(schema.sheets.slug, sheetSlug),
          eq(schema.sheets.userId, userId),
        ),
      )
      .groupBy(schema.sheets.id)
      .get();

    if (!sheet) {
      throw new Error("Sheet not found");
    }

    return sheet;
  },
);

export const updateCollection = command(
  v.object({
    id: v.string(),
    newName: v.optional(v.string()),
    newColorHue: v.optional(v.number()),
  }),
  async ({ id, newName, newColorHue }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();

    const collection = await db
      .select()
      .from(schema.collections)
      .where(
        and(
          eq(schema.collections.id, id),
          eq(schema.collections.userId, userId),
        ),
      )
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
        .where(
          and(
            eq(schema.collections.id, id),
            eq(schema.collections.userId, userId),
          ),
        );
    }
  },
);

export const deleteCollection = command(
  v.object({ id: v.string() }),
  async ({ id }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();

    // Get all sheets in the collection
    const sheetsInCollection = await db
      .select({ id: schema.sheets.id })
      .from(schema.sheets)
      .where(
        and(
          eq(schema.sheets.collectionId, id),
          eq(schema.sheets.userId, userId),
        ),
      );

    // Delete all problems in those sheets
    for (const sheet of sheetsInCollection) {
      await db
        .delete(schema.problems)
        .where(
          and(
            eq(schema.problems.sheetId, sheet.id),
            eq(schema.problems.userId, userId),
          ),
        );

      await db
        .delete(schema.uploads)
        .where(
          and(
            eq(schema.uploads.sheetId, sheet.id),
            eq(schema.uploads.userId, userId),
          ),
        );
    }

    // Delete all sheets in the collection
    await db
      .delete(schema.sheets)
      .where(
        and(
          eq(schema.sheets.collectionId, id),
          eq(schema.sheets.userId, userId),
        ),
      );

    // Delete the collection itself
    await db
      .delete(schema.collections)
      .where(
        and(
          eq(schema.collections.id, id),
          eq(schema.collections.userId, userId),
        ),
      );
  },
);
