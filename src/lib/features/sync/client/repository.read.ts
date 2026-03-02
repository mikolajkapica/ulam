import { getDefaultUserSettings } from "$lib/features/settings/shared/defaults";
import { offlineDb } from "$lib/features/sync/client/db";
import {
  buildCollectionPathCache,
  isDirectDescendantPath,
  resolveSheetByCollectionPath,
} from "$lib/features/sync/client/repository.helpers";
import { selectSheetProblemGroups } from "$lib/features/sync/client/repository.selectors";

async function resolveSheetContextLocal(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
}) {
  const [collections, sheets] = await Promise.all([
    offlineDb.collections.where("userId").equals(input.userId).toArray(),
    offlineDb.sheets.where("userId").equals(input.userId).toArray(),
  ]);

  const collectionPathById = buildCollectionPathCache(collections);
  const sheet = resolveSheetByCollectionPath({
    sheets,
    collectionPathById,
    collectionPath: input.collectionPath,
    sheetSlug: input.sheetSlug,
  });

  if (!sheet) {
    return null;
  }

  return { sheet };
}

export async function getCollectionsForUserLocal(userId: string) {
  return offlineDb.collections.where("userId").equals(userId).sortBy("createdAt");
}

export async function getCollectionWorkspaceLocal(input: {
  userId: string;
  collectionPath: string;
}) {
  const [collections, sheets] = await Promise.all([
    offlineDb.collections.where("userId").equals(input.userId).toArray(),
    offlineDb.sheets.where("userId").equals(input.userId).toArray(),
  ]);

  const collection = collections.find((item) => item.path === input.collectionPath) ?? null;
  if (!collection) {
    return null;
  }

  const directCollections = collections.filter((item) =>
    isDirectDescendantPath(item.path, input.collectionPath),
  );

  const collectionSheets = sheets
    .filter((sheet) => sheet.collectionId === collection.id)
    .sort((a, b) => b.createdAt - a.createdAt);

  return {
    collection,
    directCollections,
    sheets: collectionSheets,
  };
}

export async function getSheetLayoutLocal(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
}) {
  const [sheetContext, problems, uploads] = await Promise.all([
    resolveSheetContextLocal(input),
    offlineDb.problems.where("userId").equals(input.userId).toArray(),
    offlineDb.uploads.where("userId").equals(input.userId).toArray(),
  ]);

  if (!sheetContext) {
    return null;
  }

  const { sheet } = sheetContext;
  const sheetProblems = problems
    .filter((problem) => problem.sheetId === sheet.id)
    .map((problem) => ({
      id: problem.id,
      sourceUploadId: problem.sourceUploadId,
      sourceFileName: problem.sourceFileName,
      statement: problem.statement,
      state: problem.state,
      createdAt: problem.createdAt,
    }));

  const sheetUploads = uploads
    .filter((upload) => upload.sheetId === sheet.id)
    .map((upload) => ({ id: upload.id, fileName: upload.fileName }));

  return {
    sheet,
    groups: selectSheetProblemGroups({
      problems: sheetProblems,
      uploads: sheetUploads,
      sheetState: sheet.state,
    }),
  };
}

export async function getSheetPageLocal(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
}) {
  const [sheetContext, uploads] = await Promise.all([
    resolveSheetContextLocal(input),
    offlineDb.uploads.where("userId").equals(input.userId).toArray(),
  ]);

  if (!sheetContext) {
    return null;
  }

  const { sheet } = sheetContext;
  const sheetUploads = uploads
    .filter((upload) => upload.sheetId === sheet.id)
    .sort((a, b) => b.createdAt - a.createdAt);

  return {
    sheet,
    uploads: sheetUploads,
  };
}

export async function getProblemPageLocal(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
  problemId: string;
}) {
  const sheetContext = await resolveSheetContextLocal(input);
  if (!sheetContext) {
    return null;
  }

  const problem = await offlineDb.problems.get(input.problemId);
  if (
    !problem ||
    problem.userId !== input.userId ||
    problem.sheetId !== sheetContext.sheet.id
  ) {
    return null;
  }

  return problem;
}

export async function getUserSettingsLocal(userId: string) {
  const row = await offlineDb.userSettings.get(userId);
  if (row) {
    return row;
  }

  return getDefaultUserSettings(userId);
}
