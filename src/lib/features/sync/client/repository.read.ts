import type { ReadTransaction } from "replicache";
import { getDefaultUserSettings } from "$lib/features/settings/shared/defaults";
import {
  COLLECTION_KEY_PREFIX,
  PROBLEM_KEY_PREFIX,
  SHEET_KEY_PREFIX,
  UPLOAD_KEY_PREFIX,
  problemKey,
  parseCollectionRecord,
  parseProblemRecord,
  parseSheetRecord,
  parseUploadRecord,
  parseUserSettingsRecord,
  userSettingsKey,
} from "$lib/mutators";
import { getReplicache } from "$lib/features/sync/client/runner";
import {
  buildCollectionPathCache,
  isDirectDescendantPath,
  resolveSheetByCollectionPath,
} from "$lib/features/sync/client/repository.helpers";
import { selectSheetProblemGroups } from "$lib/features/sync/client/repository.selectors";

async function queryReplicache<T>(
  fallback: T,
  body: (tx: ReadTransaction) => Promise<T>,
): Promise<T> {
  const replicache = getReplicache();
  if (!replicache) {
    return fallback;
  }

  return replicache.query(body);
}

async function listCollectionsForUser(tx: ReadTransaction, userId: string) {
  const values = await tx.scan({ prefix: COLLECTION_KEY_PREFIX }).toArray();
  const collections = [];

  for (const value of values) {
    const parsed = parseCollectionRecord(value);
    if (parsed && parsed.userId === userId) {
      collections.push(parsed);
    }
  }

  return collections;
}

async function listSheetsForUser(tx: ReadTransaction, userId: string) {
  const values = await tx.scan({ prefix: SHEET_KEY_PREFIX }).toArray();
  const sheets = [];

  for (const value of values) {
    const parsed = parseSheetRecord(value);
    if (parsed && parsed.userId === userId) {
      sheets.push(parsed);
    }
  }

  return sheets;
}

async function listProblemsForUser(tx: ReadTransaction, userId: string) {
  const values = await tx.scan({ prefix: PROBLEM_KEY_PREFIX }).toArray();
  const problems = [];

  for (const value of values) {
    const parsed = parseProblemRecord(value);
    if (parsed && parsed.userId === userId) {
      problems.push(parsed);
    }
  }

  return problems;
}

async function listUploadsForUser(tx: ReadTransaction, userId: string) {
  const values = await tx.scan({ prefix: UPLOAD_KEY_PREFIX }).toArray();
  const uploads = [];

  for (const value of values) {
    const parsed = parseUploadRecord(value);
    if (parsed && parsed.userId === userId) {
      uploads.push(parsed);
    }
  }

  return uploads;
}

async function resolveSheetContextLocal(input: {
  tx: ReadTransaction;
  userId: string;
  collectionPath: string;
  sheetSlug: string;
}) {
  const [collections, sheets] = await Promise.all([
    listCollectionsForUser(input.tx, input.userId),
    listSheetsForUser(input.tx, input.userId),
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
  return queryReplicache([], (tx) => listCollectionsForUser(tx, userId));
}

export async function getCollectionWorkspaceLocal(input: {
  userId: string;
  collectionPath: string;
}) {
  return queryReplicache(null, async (tx) => {
    const [collections, sheets] = await Promise.all([
      listCollectionsForUser(tx, input.userId),
      listSheetsForUser(tx, input.userId),
    ]);

    const collection =
      collections.find((item) => item.path === input.collectionPath) ?? null;
    if (!collection) {
      return null;
    }

    const directCollections = collections.filter((item) =>
      isDirectDescendantPath(item.path, input.collectionPath)
    );

    const collectionSheets = sheets
      .filter((sheet) => sheet.collectionId === collection.id)
      .sort((a, b) => b.createdAt - a.createdAt);

    return {
      collection,
      directCollections,
      sheets: collectionSheets,
    };
  });
}

export async function getSheetLayoutLocal(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
}) {
  return queryReplicache(null, async (tx) => {
    const [sheetContext, problems, uploads] = await Promise.all([
      resolveSheetContextLocal({
        tx,
        userId: input.userId,
        collectionPath: input.collectionPath,
        sheetSlug: input.sheetSlug,
      }),
      listProblemsForUser(tx, input.userId),
      listUploadsForUser(tx, input.userId),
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
  });
}

export async function getSheetPageLocal(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
}) {
  return queryReplicache(null, async (tx) => {
    const [sheetContext, uploads] = await Promise.all([
      resolveSheetContextLocal({
        tx,
        userId: input.userId,
        collectionPath: input.collectionPath,
        sheetSlug: input.sheetSlug,
      }),
      listUploadsForUser(tx, input.userId),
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
  });
}

export async function getProblemPageLocal(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
  problemId: string;
}) {
  return queryReplicache(null, async (tx) => {
    const sheetContext = await resolveSheetContextLocal({
      tx,
      userId: input.userId,
      collectionPath: input.collectionPath,
      sheetSlug: input.sheetSlug,
    });
    if (!sheetContext) {
      return null;
    }

    const problem = parseProblemRecord(await tx.get(problemKey(input.problemId)));
    if (
      !problem ||
      problem.userId !== input.userId ||
      problem.sheetId !== sheetContext.sheet.id
    ) {
      return null;
    }

    return problem;
  });
}

export async function getUserSettingsLocal(userId: string) {
  return queryReplicache(getDefaultUserSettings(userId), async (tx) => {
    const row = parseUserSettingsRecord(await tx.get(userSettingsKey(userId)));
    return row ?? getDefaultUserSettings(userId);
  });
}
