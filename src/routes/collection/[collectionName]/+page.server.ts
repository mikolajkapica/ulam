import { dbService } from "$lib/server/db";
import { error } from "@sveltejs/kit";

export async function load({ params }: { params: { collectionName: string } }) {
  const name = decodeURIComponent(params.collectionName);
  const collection = await dbService.getCollectionByName(name);
  if (!collection) {
    throw error(404, "Collection not found");
  }

  return { collection };
}
