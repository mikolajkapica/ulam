import * as v from "valibot";
import { query, command, getRequestEvent } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import { eq, and, isNull, desc } from "drizzle-orm";
import { slugify } from "$lib/utils";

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
    await db.insert(schema.sheets).values({
      id,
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
    const db = getDb();
    return await db
      .select({
        id: schema.sheets.id,
        name: schema.sheets.name,
        state: schema.sheets.state,
        errorMessage: schema.sheets.errorMessage,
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
  },
);

export const deleteSheet = command(
  v.object({
    id: v.string(),
    collectionId: v.nullable(v.string()),
  }),
  async ({ id }) => {
    const db = getDb();

    // Delete all dependent rows first
    await db.delete(schema.uploads).where(eq(schema.uploads.sheetId, id));
    await db.delete(schema.problems).where(eq(schema.problems.sheetId, id));

    // Then delete the sheet
    await db.delete(schema.sheets).where(eq(schema.sheets.id, id));
  },
);

export const updateSheetState = command(
  v.object({
    id: v.string(),
    state: v.string(),
    errorMessage: v.optional(v.nullable(v.string())),
  }),
  async ({ id, state, errorMessage }) => {
    const db = getDb();
    await db
      .update(schema.sheets)
      .set({ state, errorMessage })
      .where(eq(schema.sheets.id, id));
  },
);

export const retryExtraction = command(
  v.object({ sheetId: v.string() }),
  async ({ sheetId }) => {
    const db = getDb();
    const event = getRequestEvent();
    const uploads = (event.platform?.env as { UPLOADS?: R2Bucket } | undefined)
      ?.UPLOADS;
    const context = event.platform?.context as
      | { waitUntil?: (promise: Promise<unknown>) => void }
      | undefined;

    if (!uploads) {
      throw new Error("R2 bucket not available");
    }

    // Reset sheet state
    await db
      .update(schema.sheets)
      .set({ state: "processing", errorMessage: null })
      .where(eq(schema.sheets.id, sheetId));

    // Delete existing problems
    await db
      .delete(schema.problems)
      .where(eq(schema.problems.sheetId, sheetId));

    // Reset retry count
    await db
      .update(schema.uploads)
      .set({ retryCount: 0 })
      .where(eq(schema.uploads.sheetId, sheetId));

    // Re-trigger processing from existing R2 data
    if (context?.waitUntil) {
      context.waitUntil(processSheetExtraction(sheetId, uploads));
    } else {
      await processSheetExtraction(sheetId, uploads);
    }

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
    const db = getDb();
    const event = getRequestEvent();
    const uploads = (event.platform?.env as { UPLOADS?: R2Bucket } | undefined)
      ?.UPLOADS;
    const context = event.platform?.context as
      | { waitUntil?: (promise: Promise<unknown>) => void }
      | undefined;

    if (!uploads) {
      throw new Error("R2 bucket not available");
    }

    // Reset sheet state
    await db
      .update(schema.sheets)
      .set({ state: "processing", errorMessage: null })
      .where(eq(schema.sheets.id, sheetId));

    // Delete existing problems for this sheet
    await db
      .delete(schema.problems)
      .where(eq(schema.problems.sheetId, sheetId));

    // Reset upload retry count or create new upload record
    const r2Key = `sheet-${sheetId}`;
    const existingUpload = await db
      .select()
      .from(schema.uploads)
      .where(eq(schema.uploads.sheetId, sheetId))
      .get();

    if (existingUpload) {
      await db
        .update(schema.uploads)
        .set({ retryCount: 0, mimeType, fileName: fileName || null })
        .where(eq(schema.uploads.sheetId, sheetId));
    } else {
      await db.insert(schema.uploads).values({
        id: crypto.randomUUID(),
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
    if (context?.waitUntil) {
      context.waitUntil(processSheetExtraction(sheetId, uploads));
    } else {
      await processSheetExtraction(sheetId, uploads);
    }

    return { success: true };
  },
);

export const getSheetUploads = query(
  v.object({ sheetId: v.string() }),
  async ({ sheetId }) => {
    const db = getDb();
    return await db
      .select({
        id: schema.uploads.id,
        mimeType: schema.uploads.mimeType,
        fileName: schema.uploads.fileName,
        createdAt: schema.uploads.createdAt,
      })
      .from(schema.uploads)
      .where(eq(schema.uploads.sheetId, sheetId))
      .orderBy(desc(schema.uploads.createdAt));
  },
);
