import { dbService } from "$lib/db";

export async function load() {
  const sheets = await dbService.getStandaloneSheetsWithCounts();
  return { sheets };
}
