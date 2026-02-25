import { and, eq, isNull, sql } from "drizzle-orm";
import * as schema from "./schema";

export function matchSheetCollectionId(
  userId: string,
  collectionId: string | null,
) {
  return and(
    eq(schema.sheets.userId, userId),
    collectionId === null
      ? isNull(schema.sheets.collectionId)
      : eq(schema.sheets.collectionId, collectionId),
  );
}

export function directDescendantsWhere(userId: string, collectionPath: string) {
  const parentSlashes = (collectionPath.match(/\//g) || []).length;
  const likePattern = collectionPath === "" ? "%" : `${collectionPath}/%`;
  const targetSlashCount = collectionPath === "" ? 0 : parentSlashes + 1;

  return and(
    eq(schema.collections.userId, userId),
    sql`${schema.collections.path} LIKE ${likePattern}`,
    sql`(length(${schema.collections.path}) - length(replace(${schema.collections.path}, '/', ''))) = ${targetSlashCount}`,
    sql`${schema.collections.path} != ${collectionPath}`,
  );
}
