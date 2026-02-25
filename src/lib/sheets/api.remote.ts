import * as v from "valibot";
import { query, command } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import { eq, and, isNull, desc } from "drizzle-orm";
import { slugify } from "$lib/utils";
import { matchSheetCollectionId } from "$lib/server/db/predicates";
import {
  createBackgroundRunner,
  getAuthenticatedUserIdOrThrow,
  getUploadsBucketOrThrow,
} from "$lib/server/context";

import { processSheetExtraction } from "$lib/server/processing";

export const createSheet = command(
  v.object({
    id: v.string(),
    name: v.string(),
    collectionId: v.string(),
    state: v.string(),
    createdAt: v.number(),
  }),
  async ({ id, name, collectionId, state, createdAt }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();

    const parentCollection = await db
      .select({ id: schema.collections.id })
      .from(schema.collections)
      .where(
        and(
          eq(schema.collections.id, collectionId),
          eq(schema.collections.userId, userId),
        ),
      )
      .get();

    if (!parentCollection) {
      throw new Error("Collection not found");
    }

    // Check for duplicate sheet names within collection
    const existing = await db
      .select()
      .from(schema.sheets)
      .where(
        and(
          eq(schema.sheets.userId, userId),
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
    await db.insert(schema.sheets).values({
      id,
      userId,
      name,
      slug: slugify(name),
      collectionId,
      state,
      createdAt,
    });

    // Refresh queries
    getSheetsByCollectionId(collectionId).refresh();
  },
);

export const getSheetsByCollectionId = query(
  v.nullable(v.string()),
  async (collectionId) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    return await db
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
      .groupBy(schema.sheets.id)
      .orderBy(desc(schema.sheets.createdAt));
  },
);

export const getSheetBySlug = query(
  v.object({ collectionId: v.nullable(v.string()), sheetSlug: v.string() }),
  async ({ collectionId, sheetSlug }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    const results = await db
      .select()
      .from(schema.sheets)
      .where(
        and(
          eq(schema.sheets.userId, userId),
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
  async ({
    id,
    newName,
    oldCollectionId: _oldCollectionId,
    newCollectionId,
  }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    const existingSheet = await db
      .select({ collectionId: schema.sheets.collectionId })
      .from(schema.sheets)
      .where(and(eq(schema.sheets.id, id), eq(schema.sheets.userId, userId)))
      .get();

    if (!existingSheet) {
      throw new Error("Sheet not found");
    }

    if (newCollectionId !== undefined && newCollectionId !== null) {
      const targetCollection = await db
        .select({ id: schema.collections.id })
        .from(schema.collections)
        .where(
          and(
            eq(schema.collections.id, newCollectionId),
            eq(schema.collections.userId, userId),
          ),
        )
        .get();

      if (!targetCollection) {
        throw new Error("Target collection not found");
      }
    }

    const effectiveCollectionId =
      newCollectionId !== undefined
        ? newCollectionId
        : existingSheet.collectionId;

    // Enforce unique sheet names within the collection
    if (newName) {
      const existing = await db
        .select()
        .from(schema.sheets)
        .where(
          and(
            eq(schema.sheets.userId, userId),
            effectiveCollectionId !== null
              ? eq(schema.sheets.collectionId, effectiveCollectionId)
              : isNull(schema.sheets.collectionId),
            eq(schema.sheets.name, newName),
          ),
        );
      if (existing.length > 0 && existing[0].id !== id) {
        throw new Error(
          `Sheet "${newName}" already exists in the ${effectiveCollectionId ? `collection ${effectiveCollectionId}` : "standalone sheets"}`,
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
      await db
        .update(schema.sheets)
        .set(patch)
        .where(and(eq(schema.sheets.id, id), eq(schema.sheets.userId, userId)));
    }
  },
);

export const deleteSheet = command(
  v.object({
    id: v.string(),
    collectionId: v.nullable(v.string()),
  }),
  async ({ id }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();

    // Delete dependents in FK-safe order:
    // problems.sourceUploadId -> uploads.id, so problems must go first.
    await db
      .delete(schema.problems)
      .where(
        and(
          eq(schema.problems.sheetId, id),
          eq(schema.problems.userId, userId),
        ),
      );
    await db
      .delete(schema.uploads)
      .where(
        and(eq(schema.uploads.sheetId, id), eq(schema.uploads.userId, userId)),
      );

    // Then delete the sheet
    await db
      .delete(schema.sheets)
      .where(and(eq(schema.sheets.id, id), eq(schema.sheets.userId, userId)));
  },
);

export const updateSheetState = command(
  v.object({
    id: v.string(),
    state: v.string(),
    errorMessage: v.optional(v.nullable(v.string())),
  }),
  async ({ id, state, errorMessage }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    await db
      .update(schema.sheets)
      .set({ state, errorMessage })
      .where(and(eq(schema.sheets.id, id), eq(schema.sheets.userId, userId)));
  },
);

export const retryExtraction = command(
  v.object({ sheetId: v.string() }),
  async ({ sheetId }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const runInBackground = createBackgroundRunner();
    const db = getDb();
    const uploads = getUploadsBucketOrThrow();
    const sheet = await db
      .select({ id: schema.sheets.id })
      .from(schema.sheets)
      .where(
        and(eq(schema.sheets.id, sheetId), eq(schema.sheets.userId, userId)),
      )
      .get();

    if (!sheet) {
      throw new Error("Sheet not found");
    }

    // Reset sheet state
    await db
      .update(schema.sheets)
      .set({ state: "processing", errorMessage: null })
      .where(
        and(eq(schema.sheets.id, sheetId), eq(schema.sheets.userId, userId)),
      );

    // Delete existing problems
    await db
      .delete(schema.problems)
      .where(
        and(
          eq(schema.problems.sheetId, sheetId),
          eq(schema.problems.userId, userId),
        ),
      );

    // Reset retry count
    await db
      .update(schema.uploads)
      .set({ retryCount: 0 })
      .where(
        and(
          eq(schema.uploads.sheetId, sheetId),
          eq(schema.uploads.userId, userId),
        ),
      );

    // Re-trigger processing from existing R2 data
    await runInBackground(
      processSheetExtraction(
        sheetId,
        uploads,
        userId,
        undefined,
        runInBackground,
      ),
    );

    return { success: true };
  },
);

export const retrySheetExtraction = command(
  v.object({
    sheetId: v.string(),
    fileData: v.string(),
    mimeType: v.string(),
    fileName: v.optional(v.string()),
  }),
  async ({ sheetId, fileData, mimeType, fileName }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const runInBackground = createBackgroundRunner();
    const db = getDb();
    const uploads = getUploadsBucketOrThrow();
    const sheet = await db
      .select({ id: schema.sheets.id })
      .from(schema.sheets)
      .where(
        and(eq(schema.sheets.id, sheetId), eq(schema.sheets.userId, userId)),
      )
      .get();

    if (!sheet) {
      throw new Error("Sheet not found");
    }

    // Reset sheet state
    await db
      .update(schema.sheets)
      .set({ state: "processing", errorMessage: null })
      .where(
        and(eq(schema.sheets.id, sheetId), eq(schema.sheets.userId, userId)),
      );

    // Delete existing problems for this sheet
    await db
      .delete(schema.problems)
      .where(
        and(
          eq(schema.problems.sheetId, sheetId),
          eq(schema.problems.userId, userId),
        ),
      );

    // Reset upload retry count or create new upload record
    const r2Key = `sheet-${sheetId}`;
    const existingUpload = await db
      .select()
      .from(schema.uploads)
      .where(
        and(
          eq(schema.uploads.sheetId, sheetId),
          eq(schema.uploads.userId, userId),
        ),
      )
      .get();

    if (existingUpload) {
      await db
        .update(schema.uploads)
        .set({ retryCount: 0, mimeType, fileName: fileName || null })
        .where(
          and(
            eq(schema.uploads.sheetId, sheetId),
            eq(schema.uploads.userId, userId),
          ),
        );
    } else {
      await db.insert(schema.uploads).values({
        id: crypto.randomUUID(),
        userId,
        sheetId,
        mimeType,
        fileName: fileName || null,
        r2Key,
        retryCount: 0,
        createdAt: Date.now(),
      });
    }

    // Store file data in R2
    await uploads.put(r2Key, fileData, {
      httpMetadata: { contentType: mimeType },
      customMetadata: { fileName: fileName || "unknown" },
    });

    // Start async processing
    await runInBackground(
      processSheetExtraction(
        sheetId,
        uploads,
        userId,
        undefined,
        runInBackground,
      ),
    );

    return { success: true };
  },
);

export const getSheetUploads = query(
  v.object({ sheetId: v.string() }),
  async ({ sheetId }) => {
    const userId = getAuthenticatedUserIdOrThrow();
    const db = getDb();
    return await db
      .select({
        id: schema.uploads.id,
        mimeType: schema.uploads.mimeType,
        fileName: schema.uploads.fileName,
        createdAt: schema.uploads.createdAt,
      })
      .from(schema.uploads)
      .where(
        and(
          eq(schema.uploads.sheetId, sheetId),
          eq(schema.uploads.userId, userId),
        ),
      )
      .orderBy(desc(schema.uploads.createdAt));
  },
);
