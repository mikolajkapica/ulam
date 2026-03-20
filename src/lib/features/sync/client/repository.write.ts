import type { JSONValue } from "replicache";
import { mutateWithReplicache } from "$lib/features/sync/client/runner";
import type {
  DefaultHighlightingMode,
  DefaultInputMode,
  SubmissionMode,
} from "$lib/domain";
import { SHEET_STATE, type SheetState } from "$lib/domain";

type MutationInputByName = {
  collectionCreate: {
    userId: string;
    id: string;
    name: string;
    parentPath: string;
    colorHue: number;
    createdAt: number;
  };
  collectionUpdate: {
    userId: string;
    id: string;
    newName?: string;
    newParentPath?: string;
    newColorHue?: number;
  };
  collectionDelete: {
    userId: string;
    id: string;
  };
  sheetCreate: {
    userId: string;
    id: string;
    name: string;
    collectionId: string;
    state: SheetState;
    createdAt: number;
  };
  sheetUpdate: {
    userId: string;
    id: string;
    newCollectionId?: string | null;
    newName?: string;
  };
  sheetDelete: {
    userId: string;
    id: string;
  };
  problemUpdateUserSolution: {
    userId: string;
    id: string;
    userSolution: string;
  };
  problemUpdateUserDrawing: {
    userId: string;
    id: string;
    userDrawing: JSONValue[];
  };
  problemUpdateInputMode: {
    userId: string;
    id: string;
    inputMode: SubmissionMode;
  };
  problemUpdateDrawingBoardHeight: {
    userId: string;
    id: string;
    drawingBoardHeight: number;
  };
  settingsUpdate: {
    userId: string;
    defaultInputMode?: DefaultInputMode;
    defaultHighlighting?: DefaultHighlightingMode;
  };
};

async function invokeMutation<TName extends keyof MutationInputByName>(
  mutationName: TName,
  input: MutationInputByName[TName],
) {
  await mutateWithReplicache({
    userId: input.userId,
    mutate: async (replicache) => {
      const mutation = (
        replicache.mutate as Record<string, (args: unknown) => Promise<void>>
      )[mutationName];

      if (typeof mutation !== "function") {
        throw new Error(`Unknown local mutation: ${String(mutationName)}`);
      }

      await mutation(input);
    },
  });
}

export async function createCollectionLocal(input: {
  userId: string;
  name: string;
  parentPath: string;
  colorHue: number;
  createdAt: number;
}) {
  const id = crypto.randomUUID();

  await invokeMutation("collectionCreate", {
    userId: input.userId,
    id,
    name: input.name,
    parentPath: input.parentPath,
    colorHue: input.colorHue,
    createdAt: input.createdAt,
  });

  return id;
}

export async function updateCollectionLocal(input: {
  userId: string;
  id: string;
  newName?: string;
  newParentPath?: string;
  newColorHue?: number;
}) {
  await invokeMutation("collectionUpdate", {
    userId: input.userId,
    id: input.id,
    newName: input.newName,
    newParentPath: input.newParentPath,
    newColorHue: input.newColorHue,
  });
}

export async function deleteCollectionLocal(input: { userId: string; id: string }) {
  await invokeMutation("collectionDelete", {
    userId: input.userId,
    id: input.id,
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
  await invokeMutation("sheetCreate", {
    userId: input.userId,
    id: input.id ?? crypto.randomUUID(),
    name: input.name,
    collectionId: input.collectionId,
    state: input.state ?? SHEET_STATE.READY,
    createdAt: input.createdAt ?? Date.now(),
  });
}

export async function updateSheetLocal(input: {
  userId: string;
  id: string;
  newCollectionId?: string | null;
  newName?: string;
}) {
  await invokeMutation("sheetUpdate", {
    userId: input.userId,
    id: input.id,
    newCollectionId: input.newCollectionId,
    newName: input.newName,
  });
}

export async function deleteSheetLocal(input: { userId: string; id: string }) {
  await invokeMutation("sheetDelete", {
    userId: input.userId,
    id: input.id,
  });
}

export async function updateProblemUserSolutionLocal(input: {
  userId: string;
  id: string;
  userSolution: string;
}) {
  await invokeMutation("problemUpdateUserSolution", {
    userId: input.userId,
    id: input.id,
    userSolution: input.userSolution,
  });
}

export async function updateProblemUserDrawingLocal(input: {
  userId: string;
  id: string;
  userDrawing: JSONValue[];
}) {
  await invokeMutation("problemUpdateUserDrawing", {
    userId: input.userId,
    id: input.id,
    userDrawing: input.userDrawing,
  });
}

export async function updateProblemInputModeLocal(input: {
  userId: string;
  id: string;
  inputMode: SubmissionMode;
}) {
  await invokeMutation("problemUpdateInputMode", {
    userId: input.userId,
    id: input.id,
    inputMode: input.inputMode,
  });
}

export async function updateProblemDrawingBoardHeightLocal(input: {
  userId: string;
  id: string;
  drawingBoardHeight: number;
}) {
  await invokeMutation("problemUpdateDrawingBoardHeight", {
    userId: input.userId,
    id: input.id,
    drawingBoardHeight: input.drawingBoardHeight,
  });
}

export async function updateUserSettingsLocal(input: {
  userId: string;
  defaultInputMode?: DefaultInputMode;
  defaultHighlighting?: DefaultHighlightingMode;
}) {
  await invokeMutation("settingsUpdate", {
    userId: input.userId,
    defaultInputMode: input.defaultInputMode,
    defaultHighlighting: input.defaultHighlighting,
  });
}
