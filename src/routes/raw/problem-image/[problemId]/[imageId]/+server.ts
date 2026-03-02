import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "$lib/server/db";
import {
  getAuthenticatedUserOrThrow,
  getUploadsBucketOrThrow,
} from "$lib/server/context";

export const GET: RequestHandler = async ({ params }) => {
  const user = getAuthenticatedUserOrThrow();
  const problemId = params.problemId;
  const imageId = params.imageId;

  if (!problemId || !imageId) {
    throw error(400, "Missing problem image reference");
  }

  const row = await getDb()
    .select({
      statementStructure: schema.problems.statementStructure,
    })
    .from(schema.problems)
    .where(
      and(
        eq(schema.problems.id, problemId),
        eq(schema.problems.userId, user.id),
      ),
    )
    .get();

  const statementStructure = row?.statementStructure;
  if (!statementStructure) {
    throw error(404, "Problem metadata not found");
  }

  const image = statementStructure.images.find((entry) => entry.id === imageId);
  if (!image) {
    throw error(404, "Problem image not found");
  }

  const object = await getUploadsBucketOrThrow().get(image.r2Key);
  if (!object || !object.body) {
    throw error(404, "Stored problem image not found");
  }

  return new Response(object.body, {
    headers: {
      "content-type": image.mimeType || "image/png",
      "cache-control": "private, max-age=300",
    },
  });
};
