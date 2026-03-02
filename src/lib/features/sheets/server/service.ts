import { and, eq, isNull } from "drizzle-orm";
import { error } from "@sveltejs/kit";
import { type SheetState } from "$lib/domain";
import { getDb, schema } from "$lib/server/db";
import { slugify } from "$lib/utils/path";
import { deleteSheetDependenciesForUser } from "$lib/features/sheets/server/dependencies";

function getSheetScopeLabel(collectionId: string | null) {
  return collectionId ? `collection ${collectionId}` : "standalone sheets";
}

async function assertCollectionOwned(input: { userId: string; collectionId: string }) {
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
}

async function getOwnedSheetOrThrow(input: { userId: string; id: string }) {
  const db = getDb();
  const sheet = await db
    .select()
    .from(schema.sheets)
    .where(
      and(eq(schema.sheets.id, input.id), eq(schema.sheets.userId, input.userId)),
    )
    .get();

  if (!sheet) {
    throw error(404, "Sheet not found");
  }

  return sheet;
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
  await assertCollectionOwned({
    userId: input.userId,
    collectionId: input.collectionId,
  });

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

  const db = getDb();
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

export async function updateSheetForUser(input: {
  userId: string;
  id: string;
  newCollectionId?: string | null;
  newName?: string;
}) {
  const existingSheet = await getOwnedSheetOrThrow({
    userId: input.userId,
    id: input.id,
  });

  if (input.newCollectionId !== undefined && input.newCollectionId !== null) {
    await assertCollectionOwned({
      userId: input.userId,
      collectionId: input.newCollectionId,
    });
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

  if (Object.keys(patch).length === 0) {
    return;
  }

  const db = getDb();
  await db
    .update(schema.sheets)
    .set(patch)
    .where(
      and(eq(schema.sheets.id, input.id), eq(schema.sheets.userId, input.userId)),
    );
}

export async function deleteSheetForUser(userId: string, id: string) {
  await getOwnedSheetOrThrow({ userId, id });

  await deleteSheetDependenciesForUser({
    userId,
    sheetIds: [id],
  });

  const db = getDb();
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
  await getOwnedSheetOrThrow({ userId: input.userId, id: input.id });

  const db = getDb();
  await db
    .update(schema.sheets)
    .set({ state: input.state, errorMessage: input.errorMessage })
    .where(
      and(
        eq(schema.sheets.id, input.id),
        eq(schema.sheets.userId, input.userId),
      ),
    );
}
