import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { error } from "@sveltejs/kit";
import { getDb, schema } from "$lib/server/db";
import { ensureRootCollectionForUser } from "$lib/server/db/bootstrap";
import { directDescendantsWhere } from "$lib/server/db/predicates";
import { slugify } from "$lib/utils";

export async function createCollectionForUser(input: {
  userId: string;
  id?: string;
  name: string;
  parentPath: string;
  colorHue: number;
  createdAt: number;
}) {
  const db = getDb();

  if (input.parentPath) {
    const parent = await db
      .select({ id: schema.collections.id })
      .from(schema.collections)
      .where(
        and(
          eq(schema.collections.userId, input.userId),
          eq(schema.collections.path, input.parentPath),
        ),
      )
      .get();

    if (!parent) {
      throw error(404, "Parent collection not found");
    }
  }

  const id = input.id ?? crypto.randomUUID();
  const slug = slugify(input.name);
  await db.insert(schema.collections).values({
    id,
    userId: input.userId,
    name: input.name,
    path: input.parentPath ? `${input.parentPath}/${slug}` : slug,
    colorHue: input.colorHue,
    createdAt: input.createdAt,
  });
}

export async function getCollectionsForUser(userId: string) {
  const db = getDb();
  return db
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
}

export async function getCollectionByPathForUser(
  userId: string,
  collectionPath: string,
) {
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
    throw error(404, "Collection not found");
  }

  return collection;
}

export function getDirectDescendantsOfCollectionForUser(
  userId: string,
  collectionPath: string,
) {
  const db = getDb();
  return db
    .select()
    .from(schema.collections)
    .where(directDescendantsWhere(userId, collectionPath))
    .orderBy(sql`${schema.collections.path}`);
}

export async function getSheetByPathForUser(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
}) {
  const db = getDb();
  const collectionCondition =
    input.collectionPath === ""
      ? or(
          eq(schema.collections.path, input.collectionPath),
          isNull(schema.sheets.collectionId),
        )
      : eq(schema.collections.path, input.collectionPath);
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
        eq(schema.collections.userId, input.userId),
      ),
    )
    .leftJoin(
      schema.problems,
      and(
        eq(schema.sheets.id, schema.problems.sheetId),
        eq(schema.problems.userId, input.userId),
      ),
    )
    .where(
      and(
        collectionCondition,
        eq(schema.sheets.slug, input.sheetSlug),
        eq(schema.sheets.userId, input.userId),
      ),
    )
    .groupBy(schema.sheets.id)
    .get();

  if (!sheet) {
    throw error(404, "Sheet not found");
  }

  return sheet;
}

export async function updateCollectionForUser(input: {
  userId: string;
  id: string;
  newName?: string;
  newColorHue?: number;
}) {
  const db = getDb();
  const collection = await db
    .select()
    .from(schema.collections)
    .where(
      and(
        eq(schema.collections.id, input.id),
        eq(schema.collections.userId, input.userId),
      ),
    )
    .get();

  if (!collection) {
    throw error(404, "Collection not found");
  }

  const patch: Record<string, string | number> = {};
  if (input.newName) {
    patch.name = input.newName;
    patch.path = collection.path.replace(/[^/]+$/, slugify(input.newName));
  }
  if (input.newColorHue !== undefined) {
    patch.colorHue = input.newColorHue;
  }

  if (Object.keys(patch).length > 0) {
    await db
      .update(schema.collections)
      .set(patch)
      .where(
        and(
          eq(schema.collections.id, input.id),
          eq(schema.collections.userId, input.userId),
        ),
      );
  }
}

export async function deleteCollectionForUser(userId: string, id: string) {
  const db = getDb();
  const sheetsInCollection = await db
    .select({ id: schema.sheets.id })
    .from(schema.sheets)
    .where(
      and(eq(schema.sheets.collectionId, id), eq(schema.sheets.userId, userId)),
    );

  const sheetIds = sheetsInCollection.map((sheet) => sheet.id);

  if (sheetIds.length > 0) {
    await db
      .delete(schema.problems)
      .where(
        and(
          inArray(schema.problems.sheetId, sheetIds),
          eq(schema.problems.userId, userId),
        ),
      );

    await db
      .delete(schema.uploads)
      .where(
        and(
          inArray(schema.uploads.sheetId, sheetIds),
          eq(schema.uploads.userId, userId),
        ),
      );
  }

  await db
    .delete(schema.sheets)
    .where(
      and(eq(schema.sheets.collectionId, id), eq(schema.sheets.userId, userId)),
    );

  await db
    .delete(schema.collections)
    .where(and(eq(schema.collections.id, id), eq(schema.collections.userId, userId)));
}
