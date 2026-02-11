export function getCollectionName(
  collections: Array<{ id: string; name: string }>,
  id: string | undefined,
): string {
  if (!id) return "Select a collection";
  const collection = collections.find((c) => c.id === id);
  return collection?.name ?? "Select a collection";
}
