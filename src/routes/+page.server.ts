import { getCollections } from "$lib/collections/api.remote";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
  const [collections] = await Promise.all([getCollections()]);
  return { collections };
};
