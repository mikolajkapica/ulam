import { error } from "@sveltejs/kit";
import { getDb, schema } from "$lib/server/db";
import { and, eq } from "drizzle-orm";
import type { RequestHandler } from "@sveltejs/kit";

export const GET: RequestHandler = async ({ params, platform, url }) => {
  const { collectionPath = "", sheetSlug } = params;
  const uploadId = url.searchParams.get("id");

  if (!sheetSlug) {
    error(400, "Missing sheet slug");
  }

  const db = getDb();
  const conditions = [
    eq(schema.collections.path, collectionPath),
    eq(schema.sheets.slug, sheetSlug),
  ];

  if (uploadId) {
    conditions.push(eq(schema.uploads.id, uploadId));
  }

  const upload = await db
    .select({
      id: schema.uploads.id,
      r2Key: schema.uploads.r2Key,
      fileName: schema.uploads.fileName,
      mimeType: schema.uploads.mimeType,
    })
    .from(schema.uploads)
    .leftJoin(schema.sheets, eq(schema.uploads.sheetId, schema.sheets.id))
    .leftJoin(
      schema.collections,
      eq(schema.sheets.collectionId, schema.collections.id),
    )
    .where(and(...conditions))
    .get();

  if (!upload) {
    error(404, "Raw file not found");
  }

  const uploads = (platform?.env as { UPLOADS?: R2Bucket } | undefined)
    ?.UPLOADS;

  if (!uploads) {
    error(500, "R2 bucket not available");
  }

  const object = await uploads.get(upload.r2Key);
  if (!object) {
    error(404, "Raw file not found");
  }

  const fileName = upload.fileName || "sheet";
  const headers = new Headers();
  headers.set("content-type", upload.mimeType);
  headers.set(
    "content-disposition",
    `inline; filename="${fileName.replace(/"/g, "")}"`,
  );
  const cacheControl = object.httpMetadata?.cacheControl;
  headers.set("cache-control", cacheControl || "private, max-age=0");

  return new Response(object.body, { headers });
};
