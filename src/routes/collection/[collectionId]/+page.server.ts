import { dbService } from "$lib/db";
import { error } from "@sveltejs/kit";

export async function load({ params }: { params: { collectionId: string } }) {
  const collection = await dbService.getCollectionById(params.collectionId);
  if (!collection) {
    throw error(404, "Collection not found");
  }

  const [sheets, allCollections] = await Promise.all([
    dbService.getSheetsInCollectionWithCounts(params.collectionId),
    dbService.getCollectionsWithCounts(),
  ]);

  // Filter out the current collection for the "move to" dropdown
  const otherCollections = allCollections.filter(
    (c) => c.id !== params.collectionId,
  );

  return { collection, sheets, otherCollections };
}
