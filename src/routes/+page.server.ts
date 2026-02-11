import { dbService } from "$lib/server/db";

export async function load() {
  const sheets = await dbService.getStandaloneSheetsWithCounts();
  return { sheets };
}
