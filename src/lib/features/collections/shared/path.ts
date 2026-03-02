import { slugify } from "$lib/utils/path";

export function buildCollectionPath(parentPath: string, name: string) {
  const slug = slugify(name);
  return parentPath ? `${parentPath}/${slug}` : slug;
}

export function replaceLeafSlug(path: string, newName: string) {
  return path.replace(/[^/]+$/, slugify(newName));
}

export function isDescendantPath(candidatePath: string, parentPath: string) {
  if (parentPath === "") {
    return candidatePath !== "";
  }

  return candidatePath.startsWith(`${parentPath}/`);
}

export function replacePathPrefix(
  path: string,
  fromPrefix: string,
  toPrefix: string,
) {
  if (!isDescendantPath(path, fromPrefix)) {
    return path;
  }

  return `${toPrefix}${path.slice(fromPrefix.length)}`;
}
