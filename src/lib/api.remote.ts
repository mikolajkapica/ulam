import * as v from "valibot";
import { command, query } from "$app/server";
import { error, redirect } from "@sveltejs/kit";
import {
  createBackgroundRunner,
  getUser,
  getUploadsBucketOrThrow,
} from "$lib/server/context";
import {
  DEFAULT_HIGHLIGHTING_MODE,
  DEFAULT_INPUT_MODE,
  SHEET_STATE,
  SUBMISSION_MODE,
} from "./domain";
import {
  createStripeCheckoutSessionForUser,
  createStripePortalSessionForUser,
  getBillingSummaryForUser,
} from "$lib/server/billing";
import {
  getUserSettingsByUserId,
  updateUserSettingsByUserId,
} from "$lib/server/settings/settings";
import {
  createCollectionForUser,
  deleteCollectionForUser,
  getCollectionByPathForUser,
  getCollectionsForUser,
  getDirectDescendantsOfCollectionForUser,
  getSheetByPathForUser,
  updateCollectionForUser,
} from "$lib/server/collections/collections";
import {
  createSheetForUser,
  deleteSheetForUser,
  getSheetUploadsForUser,
  getSheetsByCollectionIdForUser,
  updateSheetForUser,
  updateSheetStateForUser,
} from "$lib/server/sheets/sheets";
import {
  checkAnswerForUser,
  extractProblemsForUser,
  getProblemByPathForUser,
  getProblemTitlesForSheetByUserId,
  retryProblemSolvingForUser,
  updateProblemDrawingBoardHeightForUser,
  updateProblemInputModeForUser,
  updateProblemUserDrawingForUser,
  updateProblemUserSolutionForUser,
} from "$lib/server/problems/problems";

export const getBillingSummary = query(async () => {
  const user = getUser();
  if (!user) {
    throw redirect(302, "/auth");
  }

  return getBillingSummaryForUser(user.id);
});

export const createStripeCheckoutSession = command(v.object({}), async () => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return createStripeCheckoutSessionForUser(user);
});

export const createStripePortalSession = command(v.object({}), async () => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return createStripePortalSessionForUser(user);
});

export const getUserSettings = query(async () => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return getUserSettingsByUserId(user.id);
});

export const updateUserSettings = command(
  v.object({
    defaultInputMode: v.optional(v.picklist(Object.values(DEFAULT_INPUT_MODE))),
    defaultHighlighting: v.optional(
      v.picklist(Object.values(DEFAULT_HIGHLIGHTING_MODE)),
    ),
  }),
  async (input) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateUserSettingsByUserId(user.id, input);
  },
);

export const createCollection = command(
  v.object({
    name: v.string(),
    parentPath: v.string(),
    colorHue: v.number(),
    createdAt: v.number(),
  }),
  async (input) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await createCollectionForUser({ userId: user.id, ...input });
  },
);

export const getCollections = query(async () => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return getCollectionsForUser(user.id);
});

export const getCollectionByPath = query(
  v.object({
    collectionPath: v.string(),
  }),
  async ({ collectionPath }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return getCollectionByPathForUser(user.id, collectionPath);
  },
);

export const getDirectDescendantsOfCollection = query(
  v.object({
    collectionPath: v.string(),
  }),
  ({ collectionPath }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return getDirectDescendantsOfCollectionForUser(user.id, collectionPath);
  },
);

export const getSheetByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
  }),
  async ({ collectionPath, sheetSlug }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return getSheetByPathForUser({
      userId: user.id,
      collectionPath,
      sheetSlug,
    });
  },
);

export const updateCollection = command(
  v.object({
    id: v.string(),
    newName: v.optional(v.string()),
    newColorHue: v.optional(v.number()),
  }),
  async ({ id, newName, newColorHue }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateCollectionForUser({
      userId: user.id,
      id,
      newName,
      newColorHue,
    });
  },
);

export const deleteCollection = command(
  v.object({ id: v.string() }),
  async ({ id }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await deleteCollectionForUser(user.id, id);
  },
);

export const getSheetWithProblemsByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
  }),
  async ({ collectionPath, sheetSlug }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    const sheet = await getSheetByPathForUser({
      userId: user.id,
      collectionPath,
      sheetSlug,
    });
    const titlesData = await getProblemTitlesForSheetByUserId(
      user.id,
      sheet.id,
    );

    return {
      sheet,
      groups: titlesData.groups,
    };
  },
);

export const createSheet = command(
  v.object({
    id: v.string(),
    name: v.string(),
    collectionId: v.string(),
    state: v.picklist(Object.values(SHEET_STATE)),
    createdAt: v.number(),
  }),
  async ({ id, name, collectionId, state, createdAt }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await createSheetForUser({
      userId: user.id,
      id,
      name,
      collectionId,
      state,
      createdAt,
    });
    getSheetsByCollectionId(collectionId).refresh();
  },
);

export const getSheetsByCollectionId = query(
  v.nullable(v.string()),
  async (collectionId) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return getSheetsByCollectionIdForUser(user.id, collectionId);
  },
);

export const updateSheet = command(
  v.object({
    id: v.string(),
    newCollectionId: v.optional(v.nullable(v.string())),
    newName: v.optional(v.string()),
  }),
  async ({ id, newName, newCollectionId }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateSheetForUser({
      userId: user.id,
      id,
      newCollectionId,
      newName,
    });
  },
);

export const deleteSheet = command(
  v.object({ id: v.string() }),
  async ({ id }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await deleteSheetForUser(user.id, id);
  },
);

export const updateSheetState = command(
  v.object({
    id: v.string(),
    state: v.picklist(Object.values(SHEET_STATE)),
    errorMessage: v.optional(v.nullable(v.string())),
  }),
  async ({ id, state, errorMessage }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateSheetStateForUser({
      userId: user.id,
      id,
      state,
      errorMessage,
    });
  },
);

export const getSheetUploads = query(
  v.object({ sheetId: v.string() }),
  async ({ sheetId }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return getSheetUploadsForUser(user.id, sheetId);
  },
);

export const getProblemByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
    problemId: v.string(),
  }),
  async ({ collectionPath, sheetSlug, problemId }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return getProblemByPathForUser({
      userId: user.id,
      collectionPath,
      sheetSlug,
      problemId,
    });
  },
);

export const updateProblemUserSolution = command(
  v.object({
    id: v.string(),
    userSolution: v.string(),
  }),
  async ({ id, userSolution }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateProblemUserSolutionForUser({
      userId: user.id,
      id,
      userSolution,
    });
  },
);

export const updateProblemUserDrawing = command(
  v.object({
    id: v.string(),
    userDrawing: v.array(
      v.object({
        id: v.string(),
        points: v.array(
          v.object({
            x: v.number(),
            y: v.number(),
            pressure: v.number(),
          }),
        ),
        color: v.string(),
        size: v.number(),
        pathData: v.optional(v.string()),
        maxY: v.optional(v.number()),
      }),
    ),
  }),
  async ({ id, userDrawing }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateProblemUserDrawingForUser({
      userId: user.id,
      id,
      userDrawing,
    });
  },
);

export const updateProblemInputMode = command(
  v.object({
    id: v.string(),
    inputMode: v.picklist(Object.values(DEFAULT_INPUT_MODE)),
  }),
  async ({ id, inputMode }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateProblemInputModeForUser({
      userId: user.id,
      id,
      inputMode,
    });
  },
);

export const updateProblemDrawingBoardHeight = command(
  v.object({
    id: v.string(),
    drawingBoardHeight: v.number(),
  }),
  async ({ id, drawingBoardHeight }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    await updateProblemDrawingBoardHeightForUser({
      userId: user.id,
      id,
      drawingBoardHeight,
    });
  },
);

export const extractProblems = command(
  v.object({
    sheetId: v.string(),
    fileData: v.string(),
    mimeType: v.string(),
    fileName: v.string(),
    processAfterUpload: v.optional(v.boolean()),
    processCurrentUploadOnly: v.optional(v.boolean()),
  }),
  async ({
    sheetId,
    fileData,
    mimeType,
    fileName,
    processAfterUpload,
    processCurrentUploadOnly,
  }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    const runInBackground = createBackgroundRunner();
    const uploads = getUploadsBucketOrThrow();

    return extractProblemsForUser({
      userId: user.id,
      sheetId,
      fileData,
      mimeType,
      fileName,
      processAfterUpload,
      processCurrentUploadOnly,
      uploads,
      runInBackground,
    });
  },
);

export const checkAnswer = command(
  v.object({
    statement: v.string(),
    agentSolution: v.string(),
    userSolution: v.string(),
    submissionMode: v.picklist(Object.values(SUBMISSION_MODE)),
    drawingImageData: v.optional(v.string()),
  }),
  async ({
    statement,
    agentSolution,
    userSolution,
    submissionMode,
    drawingImageData,
  }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return checkAnswerForUser({
      userId: user.id,
      statement,
      agentSolution,
      userSolution,
      submissionMode,
      drawingImageData,
    });
  },
);

export const retryProblemSolving = command(
  v.object({ problemId: v.string() }),
  async ({ problemId }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    const runInBackground = createBackgroundRunner();

    return retryProblemSolvingForUser({
      userId: user.id,
      problemId,
      runInBackground,
    });
  },
);
