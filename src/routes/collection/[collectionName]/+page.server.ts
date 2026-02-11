import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { dbService } from "$lib/server/db";
import { getCollections } from "$lib/collections/api.remote";
import { getSheetsInCollection } from "$lib/sheets/api.remote";

export const load: PageServerLoad = async ({ params }) => {
  const name = decodeURIComponent(params.collectionName);
  const collection = await dbService.getCollectionByName(name);

  if (!collection) throw error(404, "Collection not found");
  const allCollections = await getCollections();

  return {
    collection: collection,
    otherCollections: allCollections.filter((c) => c.id != collection.id),
    sheets: await getSheetsInCollection(collection.id),
  };
};
