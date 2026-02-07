import { dbService } from "$lib/db";

export async function load({ params }: { params: { sheetId: string } }) {
  const problems = await dbService.getProblemsBySheetId(params.sheetId);
  return { problems };
}
