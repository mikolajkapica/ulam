import { and, eq, inArray, like, or } from "drizzle-orm";
import { error } from "@sveltejs/kit";
import { getDb, schema, type AppDbExecutor } from "$lib/server/db";
import {
  buildCollectionPath,
  replacePathPrefix,
} from "$lib/features/collections/shared/path";
import { planCollectionPathUpdate } from "$lib/features/collections/shared/update-plan";
import { deleteSheetDependenciesForUser } from "$lib/features/sheets/server/dependencies";

function isCollectionPathConflictError(err: unknown) {
  return (
    err instanceof Error &&
    err.message.includes("collections_userId_path_unique")
  );
}

async function getCollectionByIdForUser(
  input: { userId: string; id: string },
  db: AppDbExecutor = getDb(),
) {
  return db
    .select()
    .from(schema.collections)
    .where(
      and(
        eq(schema.collections.id, input.id),
        eq(schema.collections.userId, input.userId),
      ),
    )
    .get();
}

async function getCollectionByPathForUser(input: {
  userId: string;
  path: string;
}, db: AppDbExecutor = getDb()) {
  return db
    .select()
    .from(schema.collections)
    .where(
      and(
        eq(schema.collections.userId, input.userId),
        eq(schema.collections.path, input.path),
      ),
    )
    .get();
}

function assertMutableCollection(path: string) {
  if (path === "") {
    throw error(400, "Root collection cannot be renamed or deleted");
  }
}

export async function createCollectionForUser(input: {
  userId: string;
  id?: string;
  name: string;
  parentPath: string;
  colorHue: number;
  createdAt: number;
}, db: AppDbExecutor = getDb()) {
  if (input.parentPath) {
    const parent = await getCollectionByPathForUser({
      userId: input.userId,
      path: input.parentPath,
    }, db);

    if (!parent) {
      throw error(404, "Parent collection not found");
    }
  }

  const id = input.id ?? crypto.randomUUID();
  const path = buildCollectionPath(input.parentPath, input.name);

  const conflicting = await getCollectionByPathForUser({
    userId: input.userId,
    path,
  }, db);
  if (conflicting) {
    throw error(409, `Collection path "${path}" already exists`);
  }

  try {
    await db.insert(schema.collections).values({
      id,
      userId: input.userId,
      name: input.name,
      path,
      colorHue: input.colorHue,
      createdAt: input.createdAt,
    });
  } catch (err) {
    if (isCollectionPathConflictError(err)) {
      throw error(409, `Collection path "${path}" already exists`);
    }

    throw err;
  }
}

export async function updateCollectionForUser(input: {
  userId: string;
  id: string;
  newName?: string;
  newParentPath?: string;
  newColorHue?: number;
}, db: AppDbExecutor = getDb()) {
  const collection = await getCollectionByIdForUser({
    userId: input.userId,
    id: input.id,
  }, db);

  if (!collection) {
    throw error(404, "Collection not found");
  }

  const patch: {
    name?: string;
    path?: string;
    colorHue?: number;
  } = {};

  let descendantPathPatches: Array<{ id: string; path: string }> = [];
  let pathUpdatePlan;
  try {
    pathUpdatePlan = planCollectionPathUpdate({
      existingName: collection.name,
      existingPath: collection.path,
      newName: input.newName,
      newParentPath: input.newParentPath,
    });
  } catch (err) {
    throw error(
      400,
      err instanceof Error ? err.message : "Invalid collection update",
    );
  }

  if (pathUpdatePlan.hasPathUpdateInput) {
    if (input.newParentPath !== undefined && input.newParentPath !== "") {
      const parent = await getCollectionByPathForUser({
        userId: input.userId,
        path: input.newParentPath,
      }, db);
      if (!parent) {
        throw error(404, "Parent collection not found");
      }
    }

    if (input.newName !== undefined) {
      patch.name = input.newName;
    }

    if (pathUpdatePlan.pathChanged) {
      const conflicting = await getCollectionByPathForUser({
        userId: input.userId,
        path: pathUpdatePlan.nextPath,
      }, db);

      if (conflicting && conflicting.id !== collection.id) {
        throw error(409, `Collection path "${pathUpdatePlan.nextPath}" already exists`);
      }

      const descendants = await db
        .select({ id: schema.collections.id, path: schema.collections.path })
        .from(schema.collections)
        .where(
          and(
            eq(schema.collections.userId, input.userId),
            like(schema.collections.path, `${collection.path}/%`),
          ),
        );

      descendantPathPatches = descendants.map((item) => ({
        id: item.id,
        path: replacePathPrefix(
          item.path,
          collection.path,
          pathUpdatePlan.nextPath,
        ),
      }));
      patch.path = pathUpdatePlan.nextPath;
    }
  }

  if (input.newColorHue !== undefined) {
    patch.colorHue = input.newColorHue;
  }

  if (Object.keys(patch).length === 0) {
    return;
  }

  try {
    await db
      .update(schema.collections)
      .set(patch)
      .where(
        and(
          eq(schema.collections.id, input.id),
          eq(schema.collections.userId, input.userId),
        ),
      );

    for (const descendant of descendantPathPatches) {
      await db
        .update(schema.collections)
        .set({ path: descendant.path })
        .where(
          and(
            eq(schema.collections.id, descendant.id),
            eq(schema.collections.userId, input.userId),
          ),
        );
    }
  } catch (err) {
    if (isCollectionPathConflictError(err)) {
      throw error(409, "Collection path already exists");
    }

    throw err;
  }
}

export async function deleteCollectionForUser(
  userId: string,
  id: string,
  db: AppDbExecutor = getDb(),
) {
  const collection = await getCollectionByIdForUser({ userId, id }, db);

  if (!collection) {
    throw error(404, "Collection not found");
  }

  assertMutableCollection(collection.path);

  const subtreeCollections = await db
    .select({ id: schema.collections.id })
    .from(schema.collections)
    .where(
      and(
        eq(schema.collections.userId, userId),
        or(
          eq(schema.collections.path, collection.path),
          like(schema.collections.path, `${collection.path}/%`),
        ),
      ),
    );

  const collectionIds = subtreeCollections.map((item) => item.id);
  if (collectionIds.length === 0) {
    return;
  }

  const sheetsInSubtree = await db
    .select({ id: schema.sheets.id })
    .from(schema.sheets)
    .where(
      and(
        eq(schema.sheets.userId, userId),
        inArray(schema.sheets.collectionId, collectionIds),
      ),
    );

  const sheetIds = sheetsInSubtree.map((sheet) => sheet.id);
  await deleteSheetDependenciesForUser({ userId, sheetIds }, db);

  if (sheetIds.length > 0) {
    await db
      .delete(schema.sheets)
      .where(
        and(
          eq(schema.sheets.userId, userId),
          inArray(schema.sheets.id, sheetIds),
        ),
      );
  }

  await db
    .delete(schema.collections)
    .where(
      and(
        eq(schema.collections.userId, userId),
        inArray(schema.collections.id, collectionIds),
      ),
    );
}
