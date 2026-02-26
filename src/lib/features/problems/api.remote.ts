import * as v from "valibot";
import { command, query } from "$app/server";
import {
  createBackgroundRunner,
  getAuthenticatedUserOrThrow,
  getUploadsBucketOrThrow,
} from "$lib/server/context";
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
} from "$lib/server/problems/service";

const strokePointSchema = v.object({
  x: v.number(),
  y: v.number(),
  pressure: v.number(),
});

const strokeSchema = v.object({
  id: v.string(),
  points: v.array(strokePointSchema),
  color: v.string(),
  size: v.number(),
  pathData: v.optional(v.string()),
  maxY: v.optional(v.number()),
});

const submissionModeSchema = v.picklist(["text", "draw"]);

export const getProblemTitlesForSheet = query(v.string(), async (sheetId) => {
  const { id: userId } = getAuthenticatedUserOrThrow();
  return getProblemTitlesForSheetByUserId(userId, sheetId);
});

export const getProblemByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
    problemId: v.string(),
  }),
  async ({ collectionPath, sheetSlug, problemId }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    return getProblemByPathForUser({
      userId,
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
    const { id: userId } = getAuthenticatedUserOrThrow();
    await updateProblemUserSolutionForUser({ userId, id, userSolution });
  },
);

export const updateProblemUserDrawing = command(
  v.object({
    id: v.string(),
    userDrawing: v.array(strokeSchema),
  }),
  async ({ id, userDrawing }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await updateProblemUserDrawingForUser({ userId, id, userDrawing });
  },
);

export const updateProblemInputMode = command(
  v.object({
    id: v.string(),
    inputMode: submissionModeSchema,
  }),
  async ({ id, inputMode }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await updateProblemInputModeForUser({ userId, id, inputMode });
  },
);

export const updateProblemDrawingBoardHeight = command(
  v.object({
    id: v.string(),
    drawingBoardHeight: v.number(),
  }),
  async ({ id, drawingBoardHeight }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    await updateProblemDrawingBoardHeightForUser({
      userId,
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
    fileName: v.optional(v.string()),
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
    const { id: userId } = getAuthenticatedUserOrThrow();
    const runInBackground = createBackgroundRunner();
    const uploads = getUploadsBucketOrThrow();

    return extractProblemsForUser({
      userId,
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
    submissionMode: submissionModeSchema,
    drawingImageData: v.optional(v.string()),
  }),
  async ({
    statement,
    agentSolution,
    userSolution,
    submissionMode,
    drawingImageData,
  }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    return checkAnswerForUser({
      userId,
      statement,
      agentSolution,
      userSolution,
      submissionMode,
      drawingImageData,
    });
  },
);

export const retryProblemSolving = command(
  v.object({
    problemId: v.string(),
    statement: v.string(),
  }),
  async ({ problemId }) => {
    const { id: userId } = getAuthenticatedUserOrThrow();
    const runInBackground = createBackgroundRunner();

    return retryProblemSolvingForUser({
      userId,
      problemId,
      runInBackground,
    });
  },
);
