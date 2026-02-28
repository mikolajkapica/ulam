import {
  getCollectionByPath,
  getDirectDescendantsOfCollection,
} from "$lib/features/collections/api.remote";
import { getSheetsByCollectionId } from "$lib/features/sheets/api.remote";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  const collectionPath = params.collectionPath ?? "";

  const [collection, directCollections] = await Promise.all([
    getCollectionByPath({ collectionPath }),
    getDirectDescendantsOfCollection({ collectionPath }),
  ]);

  const sheetsRequest = getSheetsByCollectionId(collection.id);
  const sheets = await sheetsRequest;

  return {
    collection,
    directCollections,
    sheets,
  };
};
