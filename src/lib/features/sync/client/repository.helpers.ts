import type { SubscribeOptions } from "replicache";
import type {
  CollectionRecord as LocalCollection,
  SheetRecord as LocalSheet,
} from "$lib/mutators";

export type CollectionPathCache = Map<string, string>;
export type LocalSubscriptionOptions<TResult> = Partial<
  Pick<SubscribeOptions<TResult>, "onData" | "onDone" | "onError" | "isEqual">
>;

export function isDirectDescendantPath(
  candidatePath: string,
  parentPath: string,
) {
  if (parentPath === "") {
    return candidatePath !== "" && !candidatePath.includes("/");
  }

  if (!candidatePath.startsWith(`${parentPath}/`)) {
    return false;
  }

  const remainder = candidatePath.slice(parentPath.length + 1);
  return remainder.length > 0 && !remainder.includes("/");
}

export function buildCollectionPathCache(
  collections: LocalCollection[],
): CollectionPathCache {
  const cache = new Map<string, string>();

  for (const collection of collections) {
    cache.set(collection.id, collection.path);
  }

  return cache;
}

function getCollectionPathById(
  collectionPathById: CollectionPathCache,
  id: string | null,
) {
  if (!id) {
    return null;
  }

  return collectionPathById.get(id) ?? null;
}

export function resolveSheetByCollectionPath(input: {
  sheets: LocalSheet[];
  collectionPathById: CollectionPathCache;
  collectionPath: string;
  sheetSlug: string;
}) {
  return input.sheets.find((sheet) => {
    if (sheet.slug !== input.sheetSlug) {
      return false;
    }

    const path = getCollectionPathById(input.collectionPathById, sheet.collectionId);
    if (input.collectionPath === "") {
      return path === "" || path === null;
    }

    return path === input.collectionPath;
  });
}
