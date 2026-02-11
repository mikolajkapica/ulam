import { dbService } from "$lib/server/db";
import { error } from "@sveltejs/kit";

export async function load({ params }: { params: { sheetId: string } }) {
  const [sheet, problems] = await Promise.all([
    dbService.getSheetById(params.sheetId),
    dbService.getProblemsBySheetId(params.sheetId),
  ]);

  if (!sheet) {
    throw error(404, "Sheet not found");
  }

  const collection = sheet.collectionId
    ? await dbService.getCollectionById(sheet.collectionId)
    : null;

  return { sheet, problems, collectionName: collection?.name ?? null };
}
