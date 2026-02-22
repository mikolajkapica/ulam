import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "$lib/server/db";

export const GET: RequestHandler = async ({ params, url, platform }) => {
  const uploadId = url.searchParams.get("id");
  if (!uploadId) {
    throw error(400, "Missing upload id");
  }

  const collectionPath = params.collectionPath ?? "";
  const sheetSlug = params.sheetSlug;
  if (!sheetSlug) {
    throw error(400, "Missing sheet slug");
  }

  const db = getDb();
  const collectionCondition =
    collectionPath === ""
      ? isNull(schema.sheets.collectionId)
      : eq(schema.collections.path, collectionPath);
  const upload = await db
    .select({
      mimeType: schema.uploads.mimeType,
      fileName: schema.uploads.fileName,
      r2Key: schema.uploads.r2Key,
    })
    .from(schema.uploads)
    .innerJoin(schema.sheets, eq(schema.uploads.sheetId, schema.sheets.id))
    .innerJoin(
      schema.collections,
      eq(schema.sheets.collectionId, schema.collections.id),
    )
    .where(
      and(
        eq(schema.uploads.id, uploadId),
        eq(schema.sheets.slug, sheetSlug),
        collectionCondition,
      ),
    )
    .get();

  if (!upload) {
    throw error(404, "Upload not found");
  }

  const uploadsBucket = (platform?.env as { UPLOADS?: R2Bucket } | undefined)
    ?.UPLOADS;
  if (!uploadsBucket) {
    throw error(500, "R2 bucket not available");
  }

  const object = await uploadsBucket.get(upload.r2Key);
  if (!object || !object.body) {
    throw error(404, "File not found");
  }

  const rawFileName = upload.fileName ?? `${uploadId}`;
  const asciiFileName = rawFileName.replace(/[^\x20-\x7E]/g, "_");
  const encodedFileName = encodeURIComponent(rawFileName);
  return new Response(object.body, {
    headers: {
      "content-type": upload.mimeType || "application/octet-stream",
      "content-disposition": `inline; filename="${asciiFileName}"; filename*=UTF-8''${encodedFileName}`,
      "cache-control": "private, max-age=300",
    },
  });
};
