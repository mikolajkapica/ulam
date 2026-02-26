import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { and, eq, isNull, or } from "drizzle-orm";
import { getDb, schema } from "$lib/server/db";
import {
  getAuthenticatedUserOrThrow,
  getUploadsBucketOrThrow,
} from "$lib/server/context";

export const GET: RequestHandler = async ({ params, url }) => {
  const user = getAuthenticatedUserOrThrow();
  const userId = user.id;
  const uploadId = url.searchParams.get("id");
  const sheetSlug = params.sheetSlug;
  const collectionPath = params.collectionPath ?? "";
  if (!uploadId) throw error(400, "Missing upload id");
  if (!sheetSlug) throw error(400, "Missing sheet slug");

  const upload = await getDb()
    .select({
      mimeType: schema.uploads.mimeType,
      fileName: schema.uploads.fileName,
      r2Key: schema.uploads.r2Key,
    })
    .from(schema.uploads)
    .innerJoin(
      schema.sheets,
      and(
        eq(schema.uploads.sheetId, schema.sheets.id),
        eq(schema.sheets.userId, userId),
      ),
    )
    .leftJoin(
      schema.collections,
      and(
        eq(schema.sheets.collectionId, schema.collections.id),
        eq(schema.collections.userId, userId),
      ),
    )
    .where(
      and(
        eq(schema.uploads.id, uploadId),
        eq(schema.uploads.userId, userId),
        eq(schema.sheets.slug, sheetSlug),
        collectionPath === ""
          ? or(
              eq(schema.collections.path, collectionPath),
              isNull(schema.sheets.collectionId),
            )
          : eq(schema.collections.path, collectionPath),
      ),
    )
    .get();

  if (!upload) {
    throw error(404, "Upload not found");
  }

  const object = await getUploadsBucketOrThrow().get(upload.r2Key);
  if (!object || !object.body) {
    throw error(404, "File not found");
  }

  const fileName = upload.fileName ?? uploadId;
  const asciiFileName = fileName
    .replace(/[^\x20-\x7E]/g, "_")
    .replace(/["\\]/g, "_");

  return new Response(object.body, {
    headers: {
      "content-type": upload.mimeType ?? "application/octet-stream",
      "content-disposition": `inline; filename="${asciiFileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "cache-control": "private, max-age=300",
    },
  });
};
