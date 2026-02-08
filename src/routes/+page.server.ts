import { dbService } from "$lib/db";

export async function load() {
  const [collections, sheets] = await Promise.all([
    dbService.getCollectionsWithCounts(),
    dbService.getStandaloneSheetsWithCounts(),
  ]);
  return { collections, sheets };
}
