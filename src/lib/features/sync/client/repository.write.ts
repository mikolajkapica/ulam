import { slugify } from "$lib/utils";
import {
  type DefaultHighlightingMode,
  type DefaultInputMode,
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
  SyncSnapshot,
} from "$lib/features/sync/types";
import {
  type LocalCollection,
  type LocalSheet,
  offlineDb,
} from "$lib/features/sync/client/db";
import { getDefaultUserSettings } from "$lib/features/settings/shared/defaults";
import { enqueueMutation } from "$lib/features/sync/client/repository.outbox";

async function updateProblemLocalAndQueue(input: {
  userId: string;
  id: string;
  patch: {
    userSolution?: string;
    userDrawing?: unknown[];
    lastInputMode?: SubmissionMode;
    drawingBoardHeight?: number;
  };
  mutation: SyncMutationEnvelope["mutation"];
}) {
  await offlineDb.problems.update(input.id, input.patch);
  await enqueueMutation({
    userId: input.userId,
    mutation: input.mutation,
  });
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

  await enqueueMutation({
    userId: input.userId,
    mutation: {
      type: "collection.create",
      payload: {
        id,
        name: input.name,
        parentPath: input.parentPath,
        colorHue: input.colorHue,
        createdAt: input.createdAt,
      },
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

  await enqueueMutation({
    userId: input.userId,
    mutation: {
      type: "collection.update",
      payload: {
        id: input.id,
        newName: input.newName,
        newColorHue: input.newColorHue,
      },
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

  await enqueueMutation({
    userId: input.userId,
    mutation: {
      type: "collection.delete",
      payload: { id: input.id },
    },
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

  await enqueueMutation({
    userId: input.userId,
    mutation: {
      type: "sheet.update",
      payload: {
        id: input.id,
        newCollectionId: input.newCollectionId,
        newName: input.newName,
      },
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

  await enqueueMutation({
    userId: input.userId,
    mutation: {
      type: "sheet.delete",
      payload: { id: input.id },
    },
  });
}

export async function updateProblemUserSolutionLocal(input: {
  userId: string;
  id: string;
  userSolution: string;
}) {
  await updateProblemLocalAndQueue({
    userId: input.userId,
    id: input.id,
    patch: {
      userSolution: input.userSolution,
    },
    mutation: {
      type: "problem.updateUserSolution",
      payload: {
        id: input.id,
        userSolution: input.userSolution,
      },
    },
  });
}

export async function updateProblemUserDrawingLocal(input: {
  userId: string;
  id: string;
  userDrawing: unknown[];
}) {
  await updateProblemLocalAndQueue({
    userId: input.userId,
    id: input.id,
    patch: {
      userDrawing: input.userDrawing,
    },
    mutation: {
      type: "problem.updateUserDrawing",
      payload: {
        id: input.id,
        userDrawing: input.userDrawing,
      },
    },
  });
}

export async function updateProblemInputModeLocal(input: {
  userId: string;
  id: string;
  inputMode: SubmissionMode;
}) {
  await updateProblemLocalAndQueue({
    userId: input.userId,
    id: input.id,
    patch: {
      lastInputMode: input.inputMode,
    },
    mutation: {
      type: "problem.updateInputMode",
      payload: {
        id: input.id,
        inputMode: input.inputMode,
      },
    },
  });
}

export async function updateProblemDrawingBoardHeightLocal(input: {
  userId: string;
  id: string;
  drawingBoardHeight: number;
}) {
  await updateProblemLocalAndQueue({
    userId: input.userId,
    id: input.id,
    patch: {
      drawingBoardHeight: input.drawingBoardHeight,
    },
    mutation: {
      type: "problem.updateDrawingBoardHeight",
      payload: {
        id: input.id,
        drawingBoardHeight: input.drawingBoardHeight,
      },
    },
  });
}

export async function updateUserSettingsLocal(input: {
  userId: string;
  defaultInputMode?: DefaultInputMode;
  defaultHighlighting?: DefaultHighlightingMode;
}) {
  const existing = (await offlineDb.userSettings.get(input.userId)) ??
    getDefaultUserSettings(input.userId);

  await offlineDb.userSettings.put({
    userId: input.userId,
    defaultInputMode: input.defaultInputMode ?? existing.defaultInputMode,
    defaultHighlighting:
      input.defaultHighlighting ?? existing.defaultHighlighting,
  });

  await enqueueMutation({
    userId: input.userId,
    mutation: {
      type: "settings.update",
      payload: {
        defaultInputMode: input.defaultInputMode,
        defaultHighlighting: input.defaultHighlighting,
      },
    },
  });
}
