import { getStandaloneSheets } from "$lib/sheets/api.remote";
import { getCollections } from "$lib/collections/api.remote";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
  const [sheets, collections] = await Promise.all([
    getStandaloneSheets(),
    getCollections(),
  ]);

  return { sheets, collections };
};
