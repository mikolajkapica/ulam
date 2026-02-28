import { DEPENDENCIES } from "$lib/dependencies";
import { getSheetWithProblemsByPath } from "$lib/features/sheets/api.remote";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ params, depends }) => {
  depends(DEPENDENCIES.SHEET_LAYOUT_DATA);

  const collectionPath = params.collectionPath ?? "";
  const sheetSlug = params.sheetSlug;
  if (!sheetSlug) {
    throw new Error("Missing sheet slug in URL parameters");
  }

  const sheetWithProblems = await getSheetWithProblemsByPath({
    collectionPath,
    sheetSlug,
  });

  return {
    collectionPath,
    sheetSlug,
    sheetWithProblems,
  };
};
