export function getCollectionPathParam(params: Record<string, string | undefined>) {
  return params.collectionPath ?? "";
}

export function getSheetSlugParam(params: Record<string, string | undefined>) {
  const slug = params.sheetSlug;
  if (!slug) {
    throw new Error("Missing sheet slug in URL parameters");
  }

  return slug;
}

export function getProblemIdParam(params: Record<string, string | undefined>) {
  const problemId = params.problemId;
  if (!problemId) {
    throw new Error("Missing problem id in URL parameters");
  }

  return problemId;
}
