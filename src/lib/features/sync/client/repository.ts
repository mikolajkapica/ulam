import { slugify } from "$lib/utils";
import {
  SHEET_STATE,
  type SheetState,
  type DefaultHighlightingMode,
  type DefaultInputMode,
  type ProblemState,
  type SubmissionMode,
} from "$lib/domain";
import {
  buildCollectionPath,
  isDescendantPath,
  replaceLeafSlug,
  replacePathPrefix,
} from "$lib/features/collections/shared/path";
import type {
  SyncMutationEnvelope,
  SyncMutationResult,
  SyncSnapshot,
} from "$lib/features/sync/types";
import {
  type LocalCollection,
  type LocalSheet,
  type OutboxEntry,
  offlineDb,
} from "$lib/features/sync/client/db";
import {
  notifyLocalChange,
  syncState,
} from "$lib/features/sync/client/state.svelte";
import { getDefaultUserSettings } from "$lib/features/settings/shared/defaults";

const PROBLEM_TITLE_LENGTH = 120;

function isDirectDescendant(candidatePath: string, parentPath: string) {
  if (parentPath === "") {
    return candidatePath !== "" && !candidatePath.includes("/");
  }

  if (!candidatePath.startsWith(`${parentPath}/`)) {
    return false;
  }

  const remainder = candidatePath.slice(parentPath.length + 1);
  return remainder.length > 0 && !remainder.includes("/");
}

function getCollectionPathById(
  collections: LocalCollection[],
  id: string | null,
): string | null {
  if (!id) {
    return null;
  }

  const collection = collections.find((item) => item.id === id);
  return collection?.path ?? null;
}

function getSheetByPath(
  sheets: LocalSheet[],
  collections: LocalCollection[],
  input: { collectionPath: string; sheetSlug: string },
) {
  return sheets.find((sheet) => {
    if (sheet.slug !== input.sheetSlug) {
      return false;
    }

    if (input.collectionPath === "") {
      const path = getCollectionPathById(collections, sheet.collectionId);
      return path === "" || path === null;
    }

    const path = getCollectionPathById(collections, sheet.collectionId);
    return path === input.collectionPath;
  });
}

function buildProblemGroups(input: {
  problems: {
    id: string;
    sourceUploadId: string | null;
    sourceFileName: string;
    statement: string;
    state: ProblemState;
    createdAt: number;
  }[];
  uploads: { id: string; fileName: string }[];
  sheetState: SheetState;
}) {
  const sortedProblems = [...input.problems].sort((a, b) => a.createdAt - b.createdAt);
  const isSheetProcessing = input.sheetState === SHEET_STATE.PROCESSING;
  const isSheetFailed = input.sheetState === SHEET_STATE.FAILED;

  const groups = new Map<
    string,
    {
      key: string;
      label: string;
      uploadId: string | null;
      pending: boolean;
      failed: boolean;
      items: { id: string; title: string; state: ProblemState }[];
    }
  >();

  for (const problem of sortedProblems) {
    const key = problem.sourceUploadId ?? problem.sourceFileName;
    const existing = groups.get(key);
    const item = {
      id: problem.id,
      title: problem.statement.replace(/\s+/g, " ").trim().slice(0, PROBLEM_TITLE_LENGTH),
      state: problem.state,
    };

    if (existing) {
      existing.items.push(item);
      continue;
    }

    groups.set(key, {
      key,
      label: problem.sourceFileName,
      uploadId: problem.sourceUploadId,
      pending: false,
      failed: false,
      items: [item],
    });
  }

  for (const upload of input.uploads) {
    if (groups.has(upload.fileName)) {
      const existingByFileName = groups.get(upload.fileName);
      if (existingByFileName && !existingByFileName.uploadId) {
        existingByFileName.uploadId = upload.id;
      }
      continue;
    }

    if (!groups.has(upload.id)) {
      groups.set(upload.id, {
        key: upload.id,
        label: upload.fileName,
        uploadId: upload.id,
        pending: isSheetProcessing,
        failed: isSheetFailed,
        items: [],
      });
    }
  }

  return Array.from(groups.values());
}

async function queueMutation(
  userId: string,
  mutation: SyncMutationEnvelope["mutation"],
) {
  const mutationId = crypto.randomUUID();
  await offlineDb.outbox.add({
    userId,
    mutationId,
    mutation,
    createdAt: Date.now(),
    attempts: 0,
    lastError: null,
  });

  const pendingCount = await offlineDb.outbox.where("userId").equals(userId).count();
  syncState.pendingCount = pendingCount;

  notifyLocalChange();

  return mutationId;
}

export async function replaceSnapshotForUser(userId: string, snapshot: SyncSnapshot) {
  await offlineDb.transaction(
    "rw",
    [
      offlineDb.collections,
      offlineDb.sheets,
      offlineDb.problems,
      offlineDb.uploads,
      offlineDb.userSettings,
      offlineDb.syncState,
    ],
    async () => {
      await Promise.all([
        offlineDb.collections.where("userId").equals(userId).delete(),
        offlineDb.sheets.where("userId").equals(userId).delete(),
        offlineDb.problems.where("userId").equals(userId).delete(),
        offlineDb.uploads.where("userId").equals(userId).delete(),
      ]);

      if (snapshot.collections.length > 0) {
        await offlineDb.collections.bulkPut(snapshot.collections);
      }
      if (snapshot.sheets.length > 0) {
        await offlineDb.sheets.bulkPut(snapshot.sheets);
      }
      if (snapshot.problems.length > 0) {
        await offlineDb.problems.bulkPut(snapshot.problems);
      }
      if (snapshot.uploads.length > 0) {
        await offlineDb.uploads.bulkPut(snapshot.uploads);
      }

      await offlineDb.userSettings.put(snapshot.userSettings);
      await offlineDb.syncState.put({ userId, lastPulledAt: snapshot.pulledAt });
    },
  );

  notifyLocalChange();
}

export async function getCollectionsForUserLocal(userId: string) {
  return offlineDb.collections
    .where("userId")
    .equals(userId)
    .sortBy("createdAt");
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
    isDirectDescendant(item.path, input.collectionPath),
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
  const [collections, sheets, problems, uploads] = await Promise.all([
    offlineDb.collections.where("userId").equals(input.userId).toArray(),
    offlineDb.sheets.where("userId").equals(input.userId).toArray(),
    offlineDb.problems.where("userId").equals(input.userId).toArray(),
    offlineDb.uploads.where("userId").equals(input.userId).toArray(),
  ]);

  const sheet = getSheetByPath(sheets, collections, {
    collectionPath: input.collectionPath,
    sheetSlug: input.sheetSlug,
  });

  if (!sheet) {
    return null;
  }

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
    groups: buildProblemGroups({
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
  const [collections, sheets, uploads] = await Promise.all([
    offlineDb.collections.where("userId").equals(input.userId).toArray(),
    offlineDb.sheets.where("userId").equals(input.userId).toArray(),
    offlineDb.uploads.where("userId").equals(input.userId).toArray(),
  ]);

  const sheet = getSheetByPath(sheets, collections, {
    collectionPath: input.collectionPath,
    sheetSlug: input.sheetSlug,
  });

  if (!sheet) {
    return null;
  }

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
  const [collections, sheets] = await Promise.all([
    offlineDb.collections.where("userId").equals(input.userId).toArray(),
    offlineDb.sheets.where("userId").equals(input.userId).toArray(),
  ]);

  const sheet = getSheetByPath(sheets, collections, {
    collectionPath: input.collectionPath,
    sheetSlug: input.sheetSlug,
  });

  if (!sheet) {
    return null;
  }

  const problem = await offlineDb.problems.get(input.problemId);

  if (!problem || problem.userId !== input.userId || problem.sheetId !== sheet.id) {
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

export async function createCollectionLocal(input: {
  userId: string;
  name: string;
  parentPath: string;
  colorHue: number;
  createdAt: number;
}) {
  const id = crypto.randomUUID();
  const path = buildCollectionPath(input.parentPath, input.name);

  await offlineDb.collections.put({
    id,
    userId: input.userId,
    name: input.name,
    path,
    colorHue: input.colorHue,
    createdAt: input.createdAt,
  });

  await queueMutation(input.userId, {
    type: "collection.create",
    payload: {
      id,
      name: input.name,
      parentPath: input.parentPath,
      colorHue: input.colorHue,
      createdAt: input.createdAt,
    },
  });
}

export async function updateCollectionLocal(input: {
  userId: string;
  id: string;
  newName?: string;
  newColorHue?: number;
}) {
  const existing = await offlineDb.collections.get(input.id);

  if (existing && existing.userId === input.userId) {
    if (input.newName && existing.path === "") {
      throw new Error("Root collection cannot be renamed");
    }

    const patch: Partial<LocalCollection> = {};
    let oldPath: string | null = null;
    let newPath: string | null = null;

    if (input.newName) {
      patch.name = input.newName;
      oldPath = existing.path;
      newPath = replaceLeafSlug(existing.path, input.newName);
      patch.path = newPath;
    }
    if (input.newColorHue !== undefined) {
      patch.colorHue = input.newColorHue;
    }

    if (Object.keys(patch).length > 0) {
      await offlineDb.collections.update(existing.id, patch);

      if (oldPath && newPath && oldPath !== newPath) {
        const descendants = await offlineDb.collections
          .where("userId")
          .equals(input.userId)
          .filter((collection) =>
            collection.id !== existing.id &&
            isDescendantPath(collection.path, oldPath),
          )
          .toArray();

        for (const descendant of descendants) {
          await offlineDb.collections.update(descendant.id, {
            path: replacePathPrefix(descendant.path, oldPath, newPath),
          });
        }
      }
    }
  }

  await queueMutation(input.userId, {
    type: "collection.update",
    payload: {
      id: input.id,
      newName: input.newName,
      newColorHue: input.newColorHue,
    },
  });
}

export async function deleteCollectionLocal(input: { userId: string; id: string }) {
  const targetCollection = await offlineDb.collections.get(input.id);
  if (!targetCollection || targetCollection.userId !== input.userId) {
    return;
  }
  if (targetCollection.path === "") {
    throw new Error("Root collection cannot be deleted");
  }

  const subtreeCollections = await offlineDb.collections
    .where("userId")
    .equals(input.userId)
    .filter(
      (collection) =>
        collection.path === targetCollection.path ||
        isDescendantPath(collection.path, targetCollection.path),
    )
    .toArray();

  const subtreeCollectionIds = subtreeCollections.map((collection) => collection.id);

  const sheetIds =
    subtreeCollectionIds.length > 0
      ? ((await offlineDb.sheets
          .where("collectionId")
          .anyOf(subtreeCollectionIds)
          .and((sheet) => sheet.userId === input.userId)
          .primaryKeys()) as string[])
      : [];

  await offlineDb.transaction(
    "rw",
    offlineDb.collections,
    offlineDb.sheets,
    offlineDb.problems,
    offlineDb.uploads,
    async () => {
      if (sheetIds.length > 0) {
        await offlineDb.problems
          .where("sheetId")
          .anyOf(sheetIds)
          .and((problem) => problem.userId === input.userId)
          .delete();

        await offlineDb.uploads
          .where("sheetId")
          .anyOf(sheetIds)
          .and((upload) => upload.userId === input.userId)
          .delete();
      }

      await offlineDb.sheets
        .where("collectionId")
        .anyOf(subtreeCollectionIds)
        .and((sheet) => sheet.userId === input.userId)
        .delete();

      if (subtreeCollectionIds.length > 0) {
        await offlineDb.collections
          .where("id")
          .anyOf(subtreeCollectionIds)
          .and((collection) => collection.userId === input.userId)
          .delete();
      }
    },
  );

  await queueMutation(input.userId, {
    type: "collection.delete",
    payload: { id: input.id },
  });
}

export async function updateSheetLocal(input: {
  userId: string;
  id: string;
  newCollectionId?: string | null;
  newName?: string;
}) {
  const existing = await offlineDb.sheets.get(input.id);

  if (existing && existing.userId === input.userId) {
    const patch: Partial<LocalSheet> = {};

    if (input.newName !== undefined) {
      patch.name = input.newName;
      patch.slug = slugify(input.newName);
    }
    if (input.newCollectionId !== undefined) {
      patch.collectionId = input.newCollectionId;
    }

    if (Object.keys(patch).length > 0) {
      await offlineDb.sheets.update(existing.id, patch);
    }
  }

  await queueMutation(input.userId, {
    type: "sheet.update",
    payload: {
      id: input.id,
      newCollectionId: input.newCollectionId,
      newName: input.newName,
    },
  });
}

export async function deleteSheetLocal(input: { userId: string; id: string }) {
  await offlineDb.transaction(
    "rw",
    offlineDb.sheets,
    offlineDb.problems,
    offlineDb.uploads,
    async () => {
      await offlineDb.problems
        .where("sheetId")
        .equals(input.id)
        .and((problem) => problem.userId === input.userId)
        .delete();

      await offlineDb.uploads
        .where("sheetId")
        .equals(input.id)
        .and((upload) => upload.userId === input.userId)
        .delete();

      await offlineDb.sheets
        .where("id")
        .equals(input.id)
        .and((sheet) => sheet.userId === input.userId)
        .delete();
    },
  );

  await queueMutation(input.userId, {
    type: "sheet.delete",
    payload: { id: input.id },
  });
}

export async function updateProblemUserSolutionLocal(input: {
  userId: string;
  id: string;
  userSolution: string;
}) {
  await offlineDb.problems.update(input.id, {
    userSolution: input.userSolution,
  });

  await queueMutation(input.userId, {
    type: "problem.updateUserSolution",
    payload: {
      id: input.id,
      userSolution: input.userSolution,
    },
  });
}

export async function updateProblemUserDrawingLocal(input: {
  userId: string;
  id: string;
  userDrawing: unknown[];
}) {
  await offlineDb.problems.update(input.id, {
    userDrawing: input.userDrawing,
  });

  await queueMutation(input.userId, {
    type: "problem.updateUserDrawing",
    payload: {
      id: input.id,
      userDrawing: input.userDrawing,
    },
  });
}

export async function updateProblemInputModeLocal(input: {
  userId: string;
  id: string;
  inputMode: SubmissionMode;
}) {
  await offlineDb.problems.update(input.id, {
    lastInputMode: input.inputMode,
  });

  await queueMutation(input.userId, {
    type: "problem.updateInputMode",
    payload: {
      id: input.id,
      inputMode: input.inputMode,
    },
  });
}

export async function updateProblemDrawingBoardHeightLocal(input: {
  userId: string;
  id: string;
  drawingBoardHeight: number;
}) {
  await offlineDb.problems.update(input.id, {
    drawingBoardHeight: input.drawingBoardHeight,
  });

  await queueMutation(input.userId, {
    type: "problem.updateDrawingBoardHeight",
    payload: {
      id: input.id,
      drawingBoardHeight: input.drawingBoardHeight,
    },
  });
}

export async function updateUserSettingsLocal(input: {
  userId: string;
  defaultInputMode?: DefaultInputMode;
  defaultHighlighting?: DefaultHighlightingMode;
}) {
  const existing = await getUserSettingsLocal(input.userId);

  await offlineDb.userSettings.put({
    userId: input.userId,
    defaultInputMode: input.defaultInputMode ?? existing.defaultInputMode,
    defaultHighlighting:
      input.defaultHighlighting ?? existing.defaultHighlighting,
  });

  await queueMutation(input.userId, {
    type: "settings.update",
    payload: {
      defaultInputMode: input.defaultInputMode,
      defaultHighlighting: input.defaultHighlighting,
    },
  });
}

export async function getOutboxBatch(
  userId: string,
  limit = 20,
  options: {
    includeErrored?: boolean;
  } = {},
) {
  const includeErrored = options.includeErrored ?? true;
  const items = await offlineDb.outbox.where("userId").equals(userId).sortBy("createdAt");
  const filtered = includeErrored ? items : items.filter((item) => item.lastError === null);

  return filtered.slice(0, limit);
}

export async function removeOutboxEntries(ids: number[]) {
  if (ids.length === 0) {
    return;
  }

  await offlineDb.outbox.bulkDelete(ids);
  notifyLocalChange();
}

export async function markOutboxError(entry: OutboxEntry, reason: string) {
  if (!entry.id) {
    return;
  }

  await offlineDb.outbox.update(entry.id, {
    attempts: entry.attempts + 1,
    lastError: reason,
  });
  notifyLocalChange();
}

export async function clearOutboxError(entry: OutboxEntry) {
  if (!entry.id) {
    return;
  }

  await offlineDb.outbox.update(entry.id, {
    lastError: null,
  });
}

export function mapOutboxToMutationEnvelopes(entries: OutboxEntry[]) {
  return entries.map((entry) => ({
    mutationId: entry.mutationId,
    mutation: entry.mutation,
  }));
}

export function findFailedMutationReasons(results: SyncMutationResult[]) {
  return results.filter((result) => result.status === "rejected");
}

export async function updatePendingCount(userId: string) {
  const pendingCount = await offlineDb.outbox.where("userId").equals(userId).count();
  syncState.pendingCount = pendingCount;
}
