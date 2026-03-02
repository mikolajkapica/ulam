import {
  buildCollectionPath,
  isDescendantPath,
} from "$lib/features/collections/shared/path";

export type CollectionPathUpdatePlan = {
  currentParentPath: string;
  hasPathUpdateInput: boolean;
  nextName: string;
  nextParentPath: string;
  nextPath: string;
  pathChanged: boolean;
};

export function planCollectionPathUpdate(input: {
  existingName: string;
  existingPath: string;
  newName?: string;
  newParentPath?: string;
}): CollectionPathUpdatePlan {
  const currentParentPath = input.existingPath.includes("/")
    ? input.existingPath.slice(0, input.existingPath.lastIndexOf("/"))
    : "";
  const hasPathUpdateInput =
    input.newName !== undefined || input.newParentPath !== undefined;

  if (!hasPathUpdateInput) {
    return {
      currentParentPath,
      hasPathUpdateInput: false,
      nextName: input.existingName,
      nextParentPath: currentParentPath,
      nextPath: input.existingPath,
      pathChanged: false,
    };
  }

  if (input.existingPath === "") {
    throw new Error("Root collection cannot be renamed or moved");
  }

  if (input.newParentPath !== undefined) {
    if (
      input.newParentPath === input.existingPath ||
      isDescendantPath(input.newParentPath, input.existingPath)
    ) {
      throw new Error("Collection cannot be moved into itself or its descendant");
    }
  }

  const nextName = input.newName ?? input.existingName;
  const nextParentPath = input.newParentPath ?? currentParentPath;
  const nextPath = buildCollectionPath(nextParentPath, nextName);

  return {
    currentParentPath,
    hasPathUpdateInput: true,
    nextName,
    nextParentPath,
    nextPath,
    pathChanged: nextPath !== input.existingPath,
  };
}
