import { dbService } from "$lib/server/db";
import { getCollections } from "$lib/collections/api.remote";

export async function load() {
  const [sheets, collections] = await Promise.all([
    dbService.getStandaloneSheetsWithCounts(),
    getCollections(),
  ]);

  return { sheets, collections };
}
