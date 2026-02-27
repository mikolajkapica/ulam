import * as v from "valibot";
import { command, query } from "$app/server";
import { error } from "@sveltejs/kit";
import { getSheetByPathForUser } from "$lib/server/collections/service";
import {
  SUBMISSION_MODE,
  type SubmissionMode,
} from "$lib/features/problems/submission-mode";
import {
  createBackgroundRunner,
  getUser,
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

const submissionModeValues = Object.values(SUBMISSION_MODE) as [
  SubmissionMode,
  ...SubmissionMode[],
];
const submissionModeSchema = v.picklist(submissionModeValues);

export const getProblemTitlesForSheet = query(v.string(), async (sheetId) => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return getProblemTitlesForSheetByUserId(user.id, sheetId);
});

export const getProblemTitlesByPath = query(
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
    const titlesData = await getProblemTitlesForSheetByUserId(user.id, sheet.id);

    return {
      ...titlesData,
      sheetName: sheet.name,
      problemCount: sheet.problemCount,
    };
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
    userDrawing: v.array(strokeSchema),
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
    inputMode: submissionModeSchema,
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
