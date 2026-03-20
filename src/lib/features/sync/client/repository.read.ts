import type { ReadTransaction, SubscribeOptions } from "replicache";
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
import {
  getActiveReplicacheUserId,
  getReplicache,
} from "$lib/features/sync/client/runner";
import {
  buildCollectionPathCache,
  isDirectDescendantPath,
  resolveSheetByCollectionPath,
  type LocalSubscriptionOptions,
} from "$lib/features/sync/client/repository.helpers";
import { selectSheetProblemGroups } from "$lib/features/sync/client/repository.selectors";

async function queryReplicache<T>(input: {
  userId: string;
  fallback: T;
  body: (tx: ReadTransaction) => Promise<T>;
}): Promise<T> {
  const replicache = getReplicache();
  if (!replicache || getActiveReplicacheUserId() !== input.userId) {
    return input.fallback;
  }

  return replicache.query(input.body);
}

function normalizeSubscriptionOptions<T>(
  options: LocalSubscriptionOptions<T>,
): SubscribeOptions<T> {
  return {
    onData: options.onData ?? (() => {}),
    onDone: options.onDone,
    onError: options.onError,
    isEqual: options.isEqual,
  };
}

function subscribeReplicache<T>(input: {
  userId: string;
  fallback: T;
  body: (tx: ReadTransaction) => Promise<T>;
  options: LocalSubscriptionOptions<T>;
}) {
  const options = normalizeSubscriptionOptions(input.options);
  const replicache = getReplicache();
  if (!replicache || getActiveReplicacheUserId() !== input.userId) {
    options.onData(input.fallback);
    return () => {
      options.onDone?.();
    };
  }

  return replicache.subscribe(input.body, options);
}

async function listRecordsByPrefix<T>(
  tx: ReadTransaction,
  input: {
    prefix: string;
    parse: (value: unknown) => T | null;
  },
) {
  const values = await tx.scan({ prefix: input.prefix }).toArray();
  const rows: T[] = [];

  for (const value of values) {
    const parsed = input.parse(value);
    if (parsed) {
      rows.push(parsed);
    }
  }

  return rows;
}

async function listCollectionsTx(tx: ReadTransaction) {
  return listRecordsByPrefix(tx, {
    prefix: COLLECTION_KEY_PREFIX,
    parse: parseCollectionRecord,
  });
}

async function listSheetsTx(tx: ReadTransaction) {
  return listRecordsByPrefix(tx, {
    prefix: SHEET_KEY_PREFIX,
    parse: parseSheetRecord,
  });
}

async function listProblemsTx(tx: ReadTransaction) {
  return listRecordsByPrefix(tx, {
    prefix: PROBLEM_KEY_PREFIX,
    parse: parseProblemRecord,
  });
}

async function listUploadsTx(tx: ReadTransaction) {
  return listRecordsByPrefix(tx, {
    prefix: UPLOAD_KEY_PREFIX,
    parse: parseUploadRecord,
  });
}

async function resolveSheetContextTx(input: {
  tx: ReadTransaction;
  collectionPath: string;
  sheetSlug: string;
}) {
  const [collections, sheets] = await Promise.all([
    listCollectionsTx(input.tx),
    listSheetsTx(input.tx),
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

export async function queryCollectionsTx(tx: ReadTransaction) {
  return listCollectionsTx(tx);
}

export async function queryCollectionWorkspaceTx(
  tx: ReadTransaction,
  input: {
    collectionPath: string;
  },
) {
  const [collections, sheets] = await Promise.all([
    listCollectionsTx(tx),
    listSheetsTx(tx),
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
}

export async function querySheetLayoutTx(
  tx: ReadTransaction,
  input: {
    collectionPath: string;
    sheetSlug: string;
  },
) {
  const [sheetContext, problems, uploads] = await Promise.all([
    resolveSheetContextTx({
      tx,
      collectionPath: input.collectionPath,
      sheetSlug: input.sheetSlug,
    }),
    listProblemsTx(tx),
    listUploadsTx(tx),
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
      orderIndex: problem.orderIndex ?? 0,
      createdAt: problem.createdAt,
    }));

  const sheetUploads = uploads
    .filter((upload) => upload.sheetId === sheet.id)
    .map((upload) => ({
      id: upload.id,
      fileName: upload.fileName,
      createdAt: upload.createdAt,
    }))
    .sort((a, b) => a.createdAt - b.createdAt);

  return {
    sheet,
    groups: selectSheetProblemGroups({
      problems: sheetProblems,
      uploads: sheetUploads,
      sheetState: sheet.state,
    }),
  };
}

export async function querySheetPageTx(
  tx: ReadTransaction,
  input: {
    collectionPath: string;
    sheetSlug: string;
  },
) {
  const [sheetContext, uploads] = await Promise.all([
    resolveSheetContextTx({
      tx,
      collectionPath: input.collectionPath,
      sheetSlug: input.sheetSlug,
    }),
    listUploadsTx(tx),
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

export async function queryProblemPageTx(
  tx: ReadTransaction,
  input: {
    userId: string;
    collectionPath: string;
    sheetSlug: string;
    problemId: string;
  },
) {
  const sheetContext = await resolveSheetContextTx({
    tx,
    collectionPath: input.collectionPath,
    sheetSlug: input.sheetSlug,
  });
  if (!sheetContext) {
    return null;
  }

  const problem = parseProblemRecord(await tx.get(problemKey(input.problemId)));
  if (!problem || problem.userId !== input.userId || problem.sheetId !== sheetContext.sheet.id) {
    return null;
  }

  return problem;
}

export async function querySettingsTx(
  tx: ReadTransaction,
  input: { userId: string },
) {
  const row = parseUserSettingsRecord(await tx.get(userSettingsKey(input.userId)));
  if (!row || row.userId !== input.userId) {
    return getDefaultUserSettings(input.userId);
  }

  return row;
}

export async function getCollectionsForUserLocal(userId: string) {
  return queryReplicache({
    userId,
    fallback: [],
    body: queryCollectionsTx,
  });
}

export async function getCollectionWorkspaceLocal(input: {
  userId: string;
  collectionPath: string;
}) {
  return queryReplicache({
    userId: input.userId,
    fallback: null,
    body: (tx) =>
      queryCollectionWorkspaceTx(tx, {
        collectionPath: input.collectionPath,
      }),
  });
}

export async function getSheetLayoutLocal(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
}) {
  return queryReplicache({
    userId: input.userId,
    fallback: null,
    body: (tx) =>
      querySheetLayoutTx(tx, {
        collectionPath: input.collectionPath,
        sheetSlug: input.sheetSlug,
      }),
  });
}

export async function getSheetPageLocal(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
}) {
  return queryReplicache({
    userId: input.userId,
    fallback: null,
    body: (tx) =>
      querySheetPageTx(tx, {
        collectionPath: input.collectionPath,
        sheetSlug: input.sheetSlug,
      }),
  });
}

export async function getProblemPageLocal(input: {
  userId: string;
  collectionPath: string;
  sheetSlug: string;
  problemId: string;
}) {
  return queryReplicache({
    userId: input.userId,
    fallback: null,
    body: (tx) => queryProblemPageTx(tx, input),
  });
}

export async function getUserSettingsLocal(userId: string) {
  return queryReplicache({
    userId,
    fallback: getDefaultUserSettings(userId),
    body: (tx) => querySettingsTx(tx, { userId }),
  });
}

export function subscribeCollectionsForUserLocal(
  input: {
    userId: string;
  } & LocalSubscriptionOptions<Awaited<ReturnType<typeof queryCollectionsTx>>>,
) {
  return subscribeReplicache({
    userId: input.userId,
    fallback: [],
    body: queryCollectionsTx,
    options: input,
  });
}

export function subscribeCollectionWorkspaceLocal(
  input: {
    userId: string;
    collectionPath: string;
  } & LocalSubscriptionOptions<Awaited<ReturnType<typeof queryCollectionWorkspaceTx>>>,
) {
  return subscribeReplicache({
    userId: input.userId,
    fallback: null,
    body: (tx) =>
      queryCollectionWorkspaceTx(tx, {
        collectionPath: input.collectionPath,
      }),
    options: input,
  });
}

export function subscribeSheetLayoutLocal(
  input: {
    userId: string;
    collectionPath: string;
    sheetSlug: string;
  } & LocalSubscriptionOptions<Awaited<ReturnType<typeof querySheetLayoutTx>>>,
) {
  return subscribeReplicache({
    userId: input.userId,
    fallback: null,
    body: (tx) =>
      querySheetLayoutTx(tx, {
        collectionPath: input.collectionPath,
        sheetSlug: input.sheetSlug,
      }),
    options: input,
  });
}

export function subscribeSheetPageLocal(
  input: {
    userId: string;
    collectionPath: string;
    sheetSlug: string;
  } & LocalSubscriptionOptions<Awaited<ReturnType<typeof querySheetPageTx>>>,
) {
  return subscribeReplicache({
    userId: input.userId,
    fallback: null,
    body: (tx) =>
      querySheetPageTx(tx, {
        collectionPath: input.collectionPath,
        sheetSlug: input.sheetSlug,
      }),
    options: input,
  });
}

export function subscribeProblemPageLocal(
  input: {
    userId: string;
    collectionPath: string;
    sheetSlug: string;
    problemId: string;
  } & LocalSubscriptionOptions<Awaited<ReturnType<typeof queryProblemPageTx>>>,
) {
  return subscribeReplicache({
    userId: input.userId,
    fallback: null,
    body: (tx) => queryProblemPageTx(tx, input),
    options: input,
  });
}

export function subscribeUserSettingsLocal(
  input: {
    userId: string;
  } & LocalSubscriptionOptions<Awaited<ReturnType<typeof querySettingsTx>>>,
) {
  return subscribeReplicache({
    userId: input.userId,
    fallback: getDefaultUserSettings(input.userId),
    body: (tx) => querySettingsTx(tx, { userId: input.userId }),
    options: input,
  });
}
