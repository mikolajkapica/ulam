import { and, eq, isNull } from "drizzle-orm";
import { error } from "@sveltejs/kit";
import { SHEET_STATE, type SheetState } from "$lib/domain";
import { getDb, schema } from "$lib/server/db";
import { slugify } from "$lib/utils/path";
import { deleteSheetDependenciesForUser } from "$lib/features/sheets/server/dependencies";
import { extractProblemsForUser } from "$lib/features/problems/server/service";

function getSheetScopeLabel(collectionId: string | null) {
  return collectionId ? `collection ${collectionId}` : "standalone sheets";
}

export type SheetUploadFile = {
  fileData: string;
  mimeType: string;
  fileName: string;
};

function buildSheetNameFromUploadFiles(files: SheetUploadFile[]) {
  const baseNames = files.map((file) => file.fileName.replace(/\.[^/.]+$/, ""));
  return baseNames.length === 1 ? baseNames[0] : `${baseNames.join(" + ")}`;
}

function normalizeErrorMessage(errorValue: unknown) {
  if (errorValue instanceof Error) {
    return errorValue.message;
  }

  return "Unknown error";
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

export async function createSheetAndExtractProblemsForUser(input: {
  userId: string;
  collectionId: string;
  files: SheetUploadFile[];
  uploads: R2Bucket;
  runInBackground: (task: Promise<void>) => Promise<void>;
}) {
  if (input.files.length === 0) {
    throw error(400, "At least one file is required");
  }

  const sheetId = crypto.randomUUID();
  const sheetName = buildSheetNameFromUploadFiles(input.files);
  let sheetCreated = false;

  try {
    await createSheetForUser({
      userId: input.userId,
      id: sheetId,
      name: sheetName,
      collectionId: input.collectionId,
      state: SHEET_STATE.PROCESSING,
      createdAt: Date.now(),
    });
    sheetCreated = true;

    for (const [index, file] of input.files.entries()) {
      await extractProblemsForUser({
        userId: input.userId,
        sheetId,
        fileData: file.fileData,
        mimeType: file.mimeType,
        fileName: file.fileName,
        processAfterUpload: index === input.files.length - 1,
        uploads: input.uploads,
        runInBackground: input.runInBackground,
      });
    }
  } catch (errorValue) {
    if (sheetCreated) {
      await updateSheetStateForUser({
        userId: input.userId,
        id: sheetId,
        state: SHEET_STATE.FAILED,
        errorMessage: normalizeErrorMessage(errorValue),
      });
    }

    throw errorValue;
  }

  return { sheetId };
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
  const db = getDb();
  const updatedRows = await db
    .update(schema.sheets)
    .set({ state: input.state, errorMessage: input.errorMessage })
    .where(
      and(
        eq(schema.sheets.id, input.id),
        eq(schema.sheets.userId, input.userId),
      ),
    )
    .returning({ id: schema.sheets.id });

  if (updatedRows.length === 0) {
    throw error(404, "Sheet not found");
  }
}
