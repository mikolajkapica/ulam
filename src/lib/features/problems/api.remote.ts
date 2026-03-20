import * as v from "valibot";
import { command } from "$app/server";
import { SUBMISSION_MODE_VALUES } from "$lib/domain";
import {
  getAuthenticatedUserOrThrow,
  getUploadsBucketOrThrow,
} from "$lib/server/context";
import {
  checkAnswerForUser,
  extractProblemsForUser,
  startProblemResponseForUser,
  retryProblemResponseForUser,
  retryUploadExtractionForUser,
} from "$lib/features/problems/server/service";

const submissionModeSchema = v.picklist(SUBMISSION_MODE_VALUES);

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
    const user = getAuthenticatedUserOrThrow();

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
    const user = getAuthenticatedUserOrThrow();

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

export const retryUploadExtraction = command(
  v.object({
    sheetId: v.string(),
    uploadId: v.string(),
  }),
  async ({ sheetId, uploadId }) => {
    const user = getAuthenticatedUserOrThrow();

    const uploads = getUploadsBucketOrThrow();

    return retryUploadExtractionForUser({
      userId: user.id,
      sheetId,
      uploadId,
      uploads,
    });
  },
);

export const retryProblemResponse = command(
  v.object({
    problemId: v.string(),
  }),
  async ({ problemId }) => {
    const user = getAuthenticatedUserOrThrow();

    return retryProblemResponseForUser({
      userId: user.id,
      problemId,
    });
  },
);

export const startProblemResponse = command(
  v.object({
    problemId: v.string(),
  }),
  async ({ problemId }) => {
    const user = getAuthenticatedUserOrThrow();

    return startProblemResponseForUser({
      userId: user.id,
      problemId,
    });
  },
);
