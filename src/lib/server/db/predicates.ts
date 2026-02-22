import { and, eq, isNull, sql } from "drizzle-orm";
import * as schema from "./schema";

export function matchSheetCollectionId(collectionId: string | null) {
  return collectionId === null
    ? isNull(schema.sheets.collectionId)
    : eq(schema.sheets.collectionId, collectionId);
}

export function directDescendantsWhere(collectionPath: string) {
  const parentSlashes = (collectionPath.match(/\//g) || []).length;
  const likePattern = collectionPath === "" ? "%" : `${collectionPath}/%`;
  const targetSlashCount = collectionPath === "" ? 0 : parentSlashes + 1;

  return and(
    sql`${schema.collections.path} LIKE ${likePattern}`,
    sql`(length(${schema.collections.path}) - length(replace(${schema.collections.path}, '/', ''))) = ${targetSlashCount}`,
    sql`${schema.collections.path} != ${collectionPath}`,
  );
}
