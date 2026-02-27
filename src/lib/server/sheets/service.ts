import { and, desc, eq, isNull } from "drizzle-orm";
import { error } from "@sveltejs/kit";
import { SHEET_STATE, type SheetState } from "$lib/features/sheets/sheet-state";
import { getDb, schema } from "$lib/server/db";
import { matchSheetCollectionId } from "$lib/server/db/predicates";
import { processSheetExtraction } from "$lib/server/processing";
import { slugify } from "$lib/utils";

function getSheetScopeLabel(collectionId: string | null) {
  return collectionId ? `collection ${collectionId}` : "standalone sheets";
}

async function findConflictingSheetId(
  userId: string,
  name: string,
  collectionId: string | null,
) {
  const db = getDb();
  const existing = await db
    .select({ id: schema.sheets.id })
    .from(schema.sheets)
    .where(
      and(
        eq(schema.sheets.userId, userId),
        collectionId
          ? eq(schema.sheets.collectionId, collectionId)
          : isNull(schema.sheets.collectionId),
        eq(schema.sheets.name, name),
      ),
    )
    .get();

  return existing?.id ?? null;
}

export async function createSheetForUser(input: {
  userId: string;
  id: string;
  name: string;
  collectionId: string;
  state: SheetState;
  createdAt: number;
}) {
  const db = getDb();
  const parentCollection = await db
    .select({ id: schema.collections.id })
    .from(schema.collections)
    .where(
      and(
        eq(schema.collections.id, input.collectionId),
        eq(schema.collections.userId, input.userId),
      ),
    )
    .get();

  if (!parentCollection) {
    throw error(404, "Collection not found");
  }

  const conflictingSheetId = await findConflictingSheetId(
    input.userId,
    input.name,
    input.collectionId,
  );
  if (conflictingSheetId) {
    throw error(
      409,
      `Sheet "${input.name}" already exists in the ${getSheetScopeLabel(input.collectionId)}`,
    );
  }

  await db.insert(schema.sheets).values({
    id: input.id,
    userId: input.userId,
    name: input.name,
    slug: slugify(input.name),
    collectionId: input.collectionId,
    state: input.state,
    createdAt: input.createdAt,
  });
}

export function getSheetsByCollectionIdForUser(
  userId: string,
  collectionId: string | null,
) {
  const db = getDb();
  return db
    .select({
      id: schema.sheets.id,
      userId: schema.sheets.userId,
      name: schema.sheets.name,
      state: schema.sheets.state,
      errorMessage: schema.sheets.errorMessage,
      slug: schema.sheets.slug,
      collectionId: schema.sheets.collectionId,
      createdAt: schema.sheets.createdAt,
    })
    .from(schema.sheets)
    .where(matchSheetCollectionId(userId, collectionId))
    .orderBy(desc(schema.sheets.createdAt));
}

export async function updateSheetForUser(input: {
  userId: string;
  id: string;
  newCollectionId?: string | null;
  newName?: string;
}) {
  const db = getDb();
  const existingSheet = await db
    .select({ collectionId: schema.sheets.collectionId })
    .from(schema.sheets)
    .where(and(eq(schema.sheets.id, input.id), eq(schema.sheets.userId, input.userId)))
    .get();

  if (!existingSheet) {
    throw error(404, "Sheet not found");
  }

  if (input.newCollectionId !== undefined && input.newCollectionId !== null) {
    const targetCollection = await db
      .select({ id: schema.collections.id })
      .from(schema.collections)
      .where(
        and(
          eq(schema.collections.id, input.newCollectionId),
          eq(schema.collections.userId, input.userId),
        ),
      )
      .get();

    if (!targetCollection) {
      throw error(404, "Target collection not found");
    }
  }

  const effectiveCollectionId =
    input.newCollectionId !== undefined
      ? input.newCollectionId
      : existingSheet.collectionId;

  if (input.newName) {
    const conflictingSheetId = await findConflictingSheetId(
      input.userId,
      input.newName,
      effectiveCollectionId,
    );
    if (conflictingSheetId && conflictingSheetId !== input.id) {
      throw error(
        409,
        `Sheet "${input.newName}" already exists in the ${getSheetScopeLabel(effectiveCollectionId)}`,
      );
    }
  }

  const patch: Record<string, unknown> = {};
  if (input.newName !== undefined) {
    patch.name = input.newName;
    patch.slug = slugify(input.newName);
  }
  if (input.newCollectionId !== undefined) {
    patch.collectionId = input.newCollectionId;
  }

  if (Object.keys(patch).length > 0) {
    await db
      .update(schema.sheets)
      .set(patch)
      .where(and(eq(schema.sheets.id, input.id), eq(schema.sheets.userId, input.userId)));
  }
}

export async function deleteSheetForUser(userId: string, id: string) {
  const db = getDb();

  await db
    .delete(schema.problems)
    .where(and(eq(schema.problems.sheetId, id), eq(schema.problems.userId, userId)));
  await db
    .delete(schema.uploads)
    .where(and(eq(schema.uploads.sheetId, id), eq(schema.uploads.userId, userId)));

  await db
    .delete(schema.sheets)
    .where(and(eq(schema.sheets.id, id), eq(schema.sheets.userId, userId)));
}

export async function updateSheetStateForUser(input: {
  userId: string;
  id: string;
  state: SheetState;
  errorMessage?: string | null;
}) {
  const db = getDb();
  await db
    .update(schema.sheets)
    .set({ state: input.state, errorMessage: input.errorMessage })
    .where(and(eq(schema.sheets.id, input.id), eq(schema.sheets.userId, input.userId)));
}

export async function retryExtractionForUser(input: {
  userId: string;
  sheetId: string;
  uploads: R2Bucket;
  runInBackground: (task: Promise<void>) => Promise<void>;
}) {
  const db = getDb();
  const sheet = await db
    .select({ id: schema.sheets.id })
    .from(schema.sheets)
    .where(
      and(eq(schema.sheets.id, input.sheetId), eq(schema.sheets.userId, input.userId)),
    )
    .get();

  if (!sheet) {
    throw error(404, "Sheet not found");
  }

  await db
    .update(schema.sheets)
    .set({ state: SHEET_STATE.PROCESSING, errorMessage: null })
    .where(
      and(eq(schema.sheets.id, input.sheetId), eq(schema.sheets.userId, input.userId)),
    );

  await db
    .delete(schema.problems)
    .where(
      and(eq(schema.problems.sheetId, input.sheetId), eq(schema.problems.userId, input.userId)),
    );

  await db
    .update(schema.uploads)
    .set({ retryCount: 0 })
    .where(
      and(eq(schema.uploads.sheetId, input.sheetId), eq(schema.uploads.userId, input.userId)),
    );

  await input.runInBackground(
    processSheetExtraction(
      input.sheetId,
      input.uploads,
      input.userId,
      undefined,
      input.runInBackground,
    ),
  );

  return { success: true };
}

export function getSheetUploadsForUser(userId: string, sheetId: string) {
  const db = getDb();
  return db
    .select({
      id: schema.uploads.id,
      mimeType: schema.uploads.mimeType,
      fileName: schema.uploads.fileName,
      createdAt: schema.uploads.createdAt,
    })
    .from(schema.uploads)
    .where(
      and(eq(schema.uploads.sheetId, sheetId), eq(schema.uploads.userId, userId)),
    )
    .orderBy(desc(schema.uploads.createdAt));
}


