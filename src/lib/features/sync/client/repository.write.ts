import type { JSONValue } from "replicache";
import {
  mutateWithReplicache,
  syncNow,
} from "$lib/features/sync/client/runner";
import type {
  DefaultHighlightingMode,
  DefaultInputMode,
  SubmissionMode,
} from "$lib/domain";
import { SHEET_STATE, type SheetState } from "$lib/domain";

export async function createCollectionLocal(input: {
  userId: string;
  name: string;
  parentPath: string;
  colorHue: number;
  createdAt: number;
}) {
  const id = crypto.randomUUID();

  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.collectionCreate({
      userId: input.userId,
      id,
      name: input.name,
      parentPath: input.parentPath,
      colorHue: input.colorHue,
      createdAt: input.createdAt,
    });
  });

  return id;
}

export async function updateCollectionLocal(input: {
  userId: string;
  id: string;
  newName?: string;
  newColorHue?: number;
}) {
  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.collectionUpdate({
      userId: input.userId,
      id: input.id,
      newName: input.newName,
      newColorHue: input.newColorHue,
    });
  });
}

export async function deleteCollectionLocal(input: { userId: string; id: string }) {
  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.collectionDelete({
      userId: input.userId,
      id: input.id,
    });
  });
}

export async function createSheetLocal(input: {
  userId: string;
  id?: string;
  name: string;
  collectionId: string;
  state?: SheetState;
  createdAt?: number;
}) {
  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.sheetCreate({
      userId: input.userId,
      id: input.id ?? crypto.randomUUID(),
      name: input.name,
      collectionId: input.collectionId,
      state: input.state ?? SHEET_STATE.READY,
      createdAt: input.createdAt ?? Date.now(),
    });
  });
}

export async function updateSheetLocal(input: {
  userId: string;
  id: string;
  newCollectionId?: string | null;
  newName?: string;
}) {
  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.sheetUpdate({
      userId: input.userId,
      id: input.id,
      newCollectionId: input.newCollectionId,
      newName: input.newName,
    });
  });
}

export async function deleteSheetLocal(input: { userId: string; id: string }) {
  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.sheetDelete({
      userId: input.userId,
      id: input.id,
    });
  });
}

export async function updateProblemUserSolutionLocal(input: {
  userId: string;
  id: string;
  userSolution: string;
}) {
  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.problemUpdateUserSolution({
      userId: input.userId,
      id: input.id,
      userSolution: input.userSolution,
    });
  });
}

export async function updateProblemUserDrawingLocal(input: {
  userId: string;
  id: string;
  userDrawing: JSONValue[];
}) {
  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.problemUpdateUserDrawing({
      userId: input.userId,
      id: input.id,
      userDrawing: input.userDrawing,
    });
  });
}

export async function updateProblemInputModeLocal(input: {
  userId: string;
  id: string;
  inputMode: SubmissionMode;
}) {
  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.problemUpdateInputMode({
      userId: input.userId,
      id: input.id,
      inputMode: input.inputMode,
    });
  });
}

export async function updateProblemDrawingBoardHeightLocal(input: {
  userId: string;
  id: string;
  drawingBoardHeight: number;
}) {
  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.problemUpdateDrawingBoardHeight({
      userId: input.userId,
      id: input.id,
      drawingBoardHeight: input.drawingBoardHeight,
    });
  });
}

export async function updateUserSettingsLocal(input: {
  userId: string;
  defaultInputMode?: DefaultInputMode;
  defaultHighlighting?: DefaultHighlightingMode;
}) {
  await mutateWithReplicache(async (replicache) => {
    await replicache.mutate.settingsUpdate({
      userId: input.userId,
      defaultInputMode: input.defaultInputMode,
      defaultHighlighting: input.defaultHighlighting,
    });
  });
}

export async function syncNowForUser(userId: string) {
  await syncNow(userId);
}
