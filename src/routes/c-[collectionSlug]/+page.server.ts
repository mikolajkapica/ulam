import {
  getCollections,
  getCollectionBySlug,
} from "$lib/collections/api.remote";
import { getSheetsByCollectionId } from "$lib/sheets/api.remote";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  const collectionSlug = params.collectionSlug;

  const [collections, collection] = await Promise.all([
    getCollections(),
    getCollectionBySlug(collectionSlug),
  ]);

  const sheets = collection ? await getSheetsByCollectionId(collection.id) : [];

  return { collections, collection, sheets, collectionSlug };
};
