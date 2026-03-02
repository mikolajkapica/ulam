import { isDescendantPath } from "$lib/features/collections/shared/path";
import type { Collection, Sheet } from "$lib/server/db/schema";

export function uniqueById<T extends { id: string }>(items: T[]): T[] {
  return items.filter(
    (item, index, list) =>
      list.findIndex((candidate) => candidate.id === item.id) === index,
  );
}

export function getParentPath(path: string) {
  return path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
}

export function getTopLevelSelectedCollections(collections: Collection[]) {
  return uniqueById(collections)
    .filter((collection) => collection.path !== "")
    .filter(
      (collection, _, list) =>
        !list.some(
          (candidate) =>
            candidate.id !== collection.id &&
            isDescendantPath(collection.path, candidate.path),
        ),
    );
}

export function getSubtreeCollectionIds(
  allCollections: Collection[],
  roots: Collection[],
) {
  return allCollections
    .filter((candidate) =>
      roots.some(
        (root) =>
          candidate.path === root.path ||
          isDescendantPath(candidate.path, root.path),
      ),
    )
    .map((collection) => collection.id);
}

export function getBlockedDestinationIdsForCollections(
  allCollections: Collection[],
  selectedTopLevelCollections: Collection[],
) {
  return allCollections
    .filter((candidate) =>
      selectedTopLevelCollections.some(
        (selectedCollection) =>
          candidate.path === selectedCollection.path ||
          isDescendantPath(candidate.path, selectedCollection.path),
      ),
    )
    .map((collection) => collection.id);
}

export function buildCollectionMovePlan(input: {
  allCollections: Collection[];
  selectedCollections: Collection[];
  targetParentPath: string;
}) {
  const selectedTopLevelCollections = getTopLevelSelectedCollections(
    input.selectedCollections,
  );
  const blockedDestinationIds = getBlockedDestinationIdsForCollections(
    input.allCollections,
    selectedTopLevelCollections,
  );

  const collectionsToMove = selectedTopLevelCollections.filter(
    (collection) => getParentPath(collection.path) !== input.targetParentPath,
  );
  const movedCollectionIds = getSubtreeCollectionIds(
    input.allCollections,
    collectionsToMove,
  );

  return {
    blockedDestinationIds,
    collectionsToMove,
    movedCollectionIds,
    selectedTopLevelCollections,
  };
}

export function buildMixedMovePlan(input: {
  allCollections: Collection[];
  selectedCollections: Collection[];
  selectedSheets: Sheet[];
  targetCollectionId: string;
}) {
  const destinationCollection =
    input.allCollections.find(
      (collection) => collection.id === input.targetCollectionId,
    ) ?? null;
  if (!destinationCollection) {
    return {
      blockedDestinationIds: [] as string[],
      collectionsToMove: [] as Collection[],
      movedCollectionIds: [] as string[],
      selectedTopLevelCollections: [] as Collection[],
      sheetsToMove: [] as Sheet[],
      targetParentPath: null as string | null,
    };
  }

  const targetParentPath = destinationCollection.path;
  const collectionMovePlan = buildCollectionMovePlan({
    allCollections: input.allCollections,
    selectedCollections: input.selectedCollections,
    targetParentPath,
  });

  const sheetsToMove = uniqueById(input.selectedSheets)
    .filter((sheet) => Boolean(sheet.collectionId))
    .filter((sheet) => sheet.collectionId !== input.targetCollectionId)
    .filter(
      (sheet) =>
        !collectionMovePlan.movedCollectionIds.includes(sheet.collectionId ?? ""),
    );

  return {
    ...collectionMovePlan,
    sheetsToMove,
    targetParentPath,
  };
}

export function buildMixedDeletePlan(input: {
  allCollections: Collection[];
  selectedCollections: Collection[];
  selectedSheets: Sheet[];
}) {
  const selectedTopLevelCollections = getTopLevelSelectedCollections(
    input.selectedCollections,
  );
  const deletedCollectionIds = getSubtreeCollectionIds(
    input.allCollections,
    selectedTopLevelCollections,
  );

  const sheetsToDelete = uniqueById(input.selectedSheets)
    .filter((sheet) => Boolean(sheet.collectionId))
    .filter((sheet) => !deletedCollectionIds.includes(sheet.collectionId ?? ""));

  return {
    collectionsToDelete: selectedTopLevelCollections,
    deletedCollectionIds,
    sheetsToDelete,
  };
}
