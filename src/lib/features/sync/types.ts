import * as v from "valibot";
import {
  DEFAULT_HIGHLIGHTING_MODE,
  DEFAULT_INPUT_MODE,
  SHEET_STATE,
  SUBMISSION_MODE,
  type DefaultHighlightingMode,
  type DefaultInputMode,
  type ProblemState,
  type SheetState,
  type SubmissionMode,
} from "$lib/domain";

export type SyncSnapshotCollection = {
  id: string;
  userId: string;
  name: string;
  path: string;
  colorHue: number;
  createdAt: number;
};

export type SyncSnapshotSheet = {
  id: string;
  userId: string;
  name: string;
  slug: string;
  collectionId: string | null;
  state: SheetState;
  errorMessage: string | null;
  createdAt: number;
};

export type SyncSnapshotProblem = {
  id: string;
  userId: string;
  sheetId: string;
  sourceUploadId: string | null;
  sourceFileName: string;
  statement: string;
  state: ProblemState;
  errorMessage: string | null;
  userSolution: string | null;
  userDrawing: unknown;
  lastInputMode: SubmissionMode;
  drawingBoardHeight: number | null;
  agentSolution: string | null;
  hintSteps: string[] | null;
  createdAt: number;
};

export type SyncSnapshotUpload = {
  id: string;
  userId: string;
  sheetId: string;
  mimeType: string;
  fileName: string;
  createdAt: number;
};

export type SyncSnapshotUserSettings = {
  userId: string;
  defaultInputMode: DefaultInputMode;
  defaultHighlighting: DefaultHighlightingMode;
};

export type SyncSnapshot = {
  pulledAt: number;
  collections: SyncSnapshotCollection[];
  sheets: SyncSnapshotSheet[];
  problems: SyncSnapshotProblem[];
  uploads: SyncSnapshotUpload[];
  userSettings: SyncSnapshotUserSettings;
};

const defaultInputModeValues = Object.values(DEFAULT_INPUT_MODE) as [
  DefaultInputMode,
  ...DefaultInputMode[],
];
const defaultHighlightingValues = Object.values(DEFAULT_HIGHLIGHTING_MODE) as [
  DefaultHighlightingMode,
  ...DefaultHighlightingMode[],
];
const submissionModeValues = Object.values(SUBMISSION_MODE) as [
  SubmissionMode,
  ...SubmissionMode[],
];
const sheetStateValues = Object.values(SHEET_STATE) as [
  SheetState,
  ...SheetState[],
];

export const syncMutationSchema = v.variant("type", [
  v.object({
    type: v.literal("collection.create"),
    payload: v.object({
      id: v.string(),
      name: v.string(),
      parentPath: v.string(),
      colorHue: v.number(),
      createdAt: v.number(),
    }),
  }),
  v.object({
    type: v.literal("collection.update"),
    payload: v.object({
      id: v.string(),
      newName: v.optional(v.string()),
      newColorHue: v.optional(v.number()),
    }),
  }),
  v.object({
    type: v.literal("collection.delete"),
    payload: v.object({
      id: v.string(),
    }),
  }),
  v.object({
    type: v.literal("sheet.create"),
    payload: v.object({
      id: v.string(),
      name: v.string(),
      collectionId: v.string(),
      state: v.picklist(sheetStateValues),
      createdAt: v.number(),
    }),
  }),
  v.object({
    type: v.literal("sheet.update"),
    payload: v.object({
      id: v.string(),
      newCollectionId: v.optional(v.nullable(v.string())),
      newName: v.optional(v.string()),
    }),
  }),
  v.object({
    type: v.literal("sheet.delete"),
    payload: v.object({
      id: v.string(),
    }),
  }),
  v.object({
    type: v.literal("problem.updateUserSolution"),
    payload: v.object({
      id: v.string(),
      userSolution: v.string(),
    }),
  }),
  v.object({
    type: v.literal("problem.updateUserDrawing"),
    payload: v.object({
      id: v.string(),
      userDrawing: v.array(v.unknown()),
    }),
  }),
  v.object({
    type: v.literal("problem.updateInputMode"),
    payload: v.object({
      id: v.string(),
      inputMode: v.picklist(submissionModeValues),
    }),
  }),
  v.object({
    type: v.literal("problem.updateDrawingBoardHeight"),
    payload: v.object({
      id: v.string(),
      drawingBoardHeight: v.number(),
    }),
  }),
  v.object({
    type: v.literal("settings.update"),
    payload: v.object({
      defaultInputMode: v.optional(v.picklist(defaultInputModeValues)),
      defaultHighlighting: v.optional(v.picklist(defaultHighlightingValues)),
    }),
  }),
]);

export type SyncMutation = v.InferOutput<typeof syncMutationSchema>;

export const syncMutationEnvelopeSchema = v.object({
  mutationId: v.string(),
  mutation: syncMutationSchema,
});

export type SyncMutationEnvelope = v.InferOutput<
  typeof syncMutationEnvelopeSchema
>;

export type SyncMutationResult = {
  mutationId: string;
  status: "applied" | "duplicate" | "rejected";
  reason?: string;
};
