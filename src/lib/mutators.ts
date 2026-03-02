import type { JSONValue, ReadTransaction, WriteTransaction } from "replicache";
import * as v from "valibot";
import {
  DEFAULT_HIGHLIGHTING_MODE_VALUES,
  DEFAULT_INPUT_MODE_VALUES,
  PROBLEM_STATE_VALUES,
  SHEET_STATE_VALUES,
  SUBMISSION_MODE_VALUES,
  type DefaultHighlightingMode,
  type DefaultInputMode,
  type ProblemState,
  type SheetState,
  type SubmissionMode,
} from "$lib/domain";
import {
  buildCollectionPath,
  isDescendantPath,
  replacePathPrefix,
} from "$lib/features/collections/shared/path";
import { planCollectionPathUpdate } from "$lib/features/collections/shared/update-plan";
import {
  getDefaultUserSettings,
  mergeUserSettings,
} from "$lib/features/settings/shared/defaults";
import {
  hasChanges,
  pickDefined,
} from "$lib/features/settings/shared/patch";
import { slugify } from "$lib/utils/path";

export const REPLICACHE_SCHEMA_VERSION = "1";

export const COLLECTION_KEY_PREFIX = "collection/";
export const SHEET_KEY_PREFIX = "sheet/";
export const PROBLEM_KEY_PREFIX = "problem/";
export const UPLOAD_KEY_PREFIX = "upload/";
export const USER_SETTINGS_KEY_PREFIX = "userSettings/";

export const REPLICACHE_META_LOCAL_VERSION_KEY = "meta/localVersion";
export const REPLICACHE_META_SERVER_VERSION_KEY = "meta/serverVersion";

const jsonValueSchema: v.GenericSchema<unknown, JSONValue> = v.lazy(() =>
  v.union([
    v.null(),
    v.string(),
    v.number(),
    v.boolean(),
    v.array(jsonValueSchema),
    v.record(v.string(), jsonValueSchema),
  ]),
);

export function assertJsonValue(value: unknown): JSONValue {
  return v.parse(jsonValueSchema, value);
}

export function collectionKey(id: string) {
  return `${COLLECTION_KEY_PREFIX}${id}`;
}

export function sheetKey(id: string) {
  return `${SHEET_KEY_PREFIX}${id}`;
}

export function problemKey(id: string) {
  return `${PROBLEM_KEY_PREFIX}${id}`;
}

export function uploadKey(id: string) {
  return `${UPLOAD_KEY_PREFIX}${id}`;
}

export function userSettingsKey(userId: string) {
  return `${USER_SETTINGS_KEY_PREFIX}${userId}`;
}

export const collectionRecordSchema = v.object({
  id: v.string(),
  userId: v.string(),
  name: v.string(),
  path: v.string(),
  colorHue: v.number(),
  createdAt: v.number(),
});

export const sheetRecordSchema = v.object({
  id: v.string(),
  userId: v.string(),
  name: v.string(),
  slug: v.string(),
  collectionId: v.nullable(v.string()),
  state: v.picklist(SHEET_STATE_VALUES),
  errorMessage: v.nullable(v.string()),
  createdAt: v.number(),
});

export const problemRecordSchema = v.object({
  id: v.string(),
  userId: v.string(),
  sheetId: v.string(),
  sourceUploadId: v.nullable(v.string()),
  sourceFileName: v.string(),
  exerciseKey: v.optional(v.nullable(v.string()), null),
  orderIndex: v.optional(v.number(), 0),
  statement: v.string(),
  statementStructure: v.optional(v.nullable(jsonValueSchema), null),
  state: v.picklist(PROBLEM_STATE_VALUES),
  errorMessage: v.nullable(v.string()),
  userSolution: v.nullable(v.string()),
  userDrawing: v.nullable(jsonValueSchema),
  lastInputMode: v.picklist(SUBMISSION_MODE_VALUES),
  drawingBoardHeight: v.nullable(v.number()),
  agentSolution: v.nullable(v.string()),
  hintSteps: v.nullable(v.array(v.string())),
  createdAt: v.number(),
});

export const uploadRecordSchema = v.object({
  id: v.string(),
  userId: v.string(),
  sheetId: v.string(),
  mimeType: v.string(),
  fileName: v.string(),
  createdAt: v.number(),
});

export const userSettingsRecordSchema = v.object({
  userId: v.string(),
  defaultInputMode: v.picklist(DEFAULT_INPUT_MODE_VALUES),
  defaultHighlighting: v.picklist(DEFAULT_HIGHLIGHTING_MODE_VALUES),
});

export type CollectionRecord = v.InferOutput<typeof collectionRecordSchema>;
export type SheetRecord = v.InferOutput<typeof sheetRecordSchema>;
export type ProblemRecord = v.InferOutput<typeof problemRecordSchema>;
export type UploadRecord = v.InferOutput<typeof uploadRecordSchema>;
export type UserSettingsRecord = v.InferOutput<typeof userSettingsRecordSchema>;

export const collectionCreateArgsSchema = v.object({
  userId: v.string(),
  id: v.string(),
  name: v.string(),
  parentPath: v.string(),
  colorHue: v.number(),
  createdAt: v.number(),
});

export const collectionUpdateArgsSchema = v.object({
  userId: v.string(),
  id: v.string(),
  newName: v.optional(v.string()),
  newParentPath: v.optional(v.string()),
  newColorHue: v.optional(v.number()),
});

export const collectionDeleteArgsSchema = v.object({
  userId: v.string(),
  id: v.string(),
});

export const sheetCreateArgsSchema = v.object({
  userId: v.string(),
  id: v.string(),
  name: v.string(),
  collectionId: v.string(),
  state: v.picklist(SHEET_STATE_VALUES),
  createdAt: v.number(),
});

export const sheetUpdateArgsSchema = v.object({
  userId: v.string(),
  id: v.string(),
  newCollectionId: v.optional(v.nullable(v.string())),
  newName: v.optional(v.string()),
});

export const sheetDeleteArgsSchema = v.object({
  userId: v.string(),
  id: v.string(),
});

export const problemUpdateUserSolutionArgsSchema = v.object({
  userId: v.string(),
  id: v.string(),
  userSolution: v.string(),
});

export const problemUpdateUserDrawingArgsSchema = v.object({
  userId: v.string(),
  id: v.string(),
  userDrawing: v.array(jsonValueSchema),
});

export const problemUpdateInputModeArgsSchema = v.object({
  userId: v.string(),
  id: v.string(),
  inputMode: v.picklist(SUBMISSION_MODE_VALUES),
});

export const problemUpdateDrawingBoardHeightArgsSchema = v.object({
  userId: v.string(),
  id: v.string(),
  drawingBoardHeight: v.number(),
});

export const settingsUpdateArgsSchema = v.object({
  userId: v.string(),
  defaultInputMode: v.optional(v.picklist(DEFAULT_INPUT_MODE_VALUES)),
  defaultHighlighting: v.optional(v.picklist(DEFAULT_HIGHLIGHTING_MODE_VALUES)),
});

export type CollectionCreateArgs = v.InferOutput<typeof collectionCreateArgsSchema>;
export type CollectionUpdateArgs = v.InferOutput<typeof collectionUpdateArgsSchema>;
export type CollectionDeleteArgs = v.InferOutput<typeof collectionDeleteArgsSchema>;
export type SheetCreateArgs = v.InferOutput<typeof sheetCreateArgsSchema>;
export type SheetUpdateArgs = v.InferOutput<typeof sheetUpdateArgsSchema>;
export type SheetDeleteArgs = v.InferOutput<typeof sheetDeleteArgsSchema>;
export type ProblemUpdateUserSolutionArgs = v.InferOutput<
  typeof problemUpdateUserSolutionArgsSchema
>;
export type ProblemUpdateUserDrawingArgs = v.InferOutput<
  typeof problemUpdateUserDrawingArgsSchema
>;
export type ProblemUpdateInputModeArgs = v.InferOutput<
  typeof problemUpdateInputModeArgsSchema
>;
export type ProblemUpdateDrawingBoardHeightArgs = v.InferOutput<
  typeof problemUpdateDrawingBoardHeightArgsSchema
>;
export type SettingsUpdateArgs = v.InferOutput<typeof settingsUpdateArgsSchema>;

export type MutationName =
  | "collectionCreate"
  | "collectionUpdate"
  | "collectionDelete"
  | "sheetCreate"
  | "sheetUpdate"
  | "sheetDelete"
  | "problemUpdateUserSolution"
  | "problemUpdateUserDrawing"
  | "problemUpdateInputMode"
  | "problemUpdateDrawingBoardHeight"
  | "settingsUpdate";

export const mutationArgSchemas = {
  collectionCreate: collectionCreateArgsSchema,
  collectionUpdate: collectionUpdateArgsSchema,
  collectionDelete: collectionDeleteArgsSchema,
  sheetCreate: sheetCreateArgsSchema,
  sheetUpdate: sheetUpdateArgsSchema,
  sheetDelete: sheetDeleteArgsSchema,
  problemUpdateUserSolution: problemUpdateUserSolutionArgsSchema,
  problemUpdateUserDrawing: problemUpdateUserDrawingArgsSchema,
  problemUpdateInputMode: problemUpdateInputModeArgsSchema,
  problemUpdateDrawingBoardHeight: problemUpdateDrawingBoardHeightArgsSchema,
  settingsUpdate: settingsUpdateArgsSchema,
} as const;

function safeParse<T>(
  schema: v.BaseSchema<unknown, T, v.BaseIssue<unknown>>,
  value: unknown,
): T | null {
  const parsed = v.safeParse(schema, value);
  return parsed.success ? parsed.output : null;
}

export function parseCollectionRecord(value: unknown) {
  return safeParse(collectionRecordSchema, value);
}

export function parseSheetRecord(value: unknown) {
  return safeParse(sheetRecordSchema, value);
}

export function parseProblemRecord(value: unknown) {
  return safeParse(problemRecordSchema, value);
}

export function parseUploadRecord(value: unknown) {
  return safeParse(uploadRecordSchema, value);
}

export function parseUserSettingsRecord(value: unknown) {
  return safeParse(userSettingsRecordSchema, value);
}

export function assertCollectionRecord(value: unknown) {
  return v.parse(collectionRecordSchema, value);
}

export function assertSheetRecord(value: unknown) {
  return v.parse(sheetRecordSchema, value);
}

export function assertProblemRecord(value: unknown) {
  return v.parse(problemRecordSchema, value);
}

export function assertUploadRecord(value: unknown) {
  return v.parse(uploadRecordSchema, value);
}

export function assertUserSettingsRecord(value: unknown) {
  return v.parse(userSettingsRecordSchema, value);
}

export function assertReplicacheValueByKey(key: string, value: unknown): JSONValue {
  if (key.startsWith(COLLECTION_KEY_PREFIX)) {
    return assertCollectionRecord(value);
  }

  if (key.startsWith(SHEET_KEY_PREFIX)) {
    return assertSheetRecord(value);
  }

  if (key.startsWith(PROBLEM_KEY_PREFIX)) {
    return assertProblemRecord(value);
  }

  if (key.startsWith(UPLOAD_KEY_PREFIX)) {
    return assertUploadRecord(value);
  }

  if (key.startsWith(USER_SETTINGS_KEY_PREFIX)) {
    return assertUserSettingsRecord(value);
  }

  if (key === REPLICACHE_META_LOCAL_VERSION_KEY || key === REPLICACHE_META_SERVER_VERSION_KEY) {
    return v.parse(v.number(), value);
  }

  throw new Error(`Unsupported Replicache key: ${key}`);
}

function getUserIdFromArgs(args: { userId: string }) {
  return args.userId;
}

function isOwnedByUser<T extends { userId: string }>(record: T | null, userId: string): record is T {
  return record !== null && record.userId === userId;
}

async function listRecordsByPrefix<T extends { userId: string }>(
  tx: ReadTransaction,
  input: {
    prefix: string;
    userId: string;
    parse: (value: unknown) => T | null;
  },
) {
  const values = await tx.scan({ prefix: input.prefix }).toArray();
  const records: T[] = [];

  for (const value of values) {
    const parsed = input.parse(value);
    if (parsed && parsed.userId === input.userId) {
      records.push(parsed);
    }
  }

  return records;
}

async function listCollectionsForUser(tx: ReadTransaction, userId: string) {
  return listRecordsByPrefix(tx, {
    prefix: COLLECTION_KEY_PREFIX,
    userId,
    parse: parseCollectionRecord,
  });
}

async function listSheetsForUser(tx: ReadTransaction, userId: string) {
  return listRecordsByPrefix(tx, {
    prefix: SHEET_KEY_PREFIX,
    userId,
    parse: parseSheetRecord,
  });
}

async function listProblemsForUser(tx: ReadTransaction, userId: string) {
  return listRecordsByPrefix(tx, {
    prefix: PROBLEM_KEY_PREFIX,
    userId,
    parse: parseProblemRecord,
  });
}

async function listUploadsForUser(tx: ReadTransaction, userId: string) {
  return listRecordsByPrefix(tx, {
    prefix: UPLOAD_KEY_PREFIX,
    userId,
    parse: parseUploadRecord,
  });
}

async function findCollectionByPathForUser(
  tx: ReadTransaction,
  input: { userId: string; path: string },
) {
  const collections = await listCollectionsForUser(tx, input.userId);
  return collections.find((collection) => collection.path === input.path) ?? null;
}

async function findConflictingSheetForUser(input: {
  tx: ReadTransaction;
  userId: string;
  name: string;
  collectionId: string | null;
  excludeId?: string;
}) {
  const sheets = await listSheetsForUser(input.tx, input.userId);
  return (
    sheets.find((sheet) =>
      sheet.collectionId === input.collectionId &&
      sheet.name === input.name &&
      sheet.id !== input.excludeId,
    ) ?? null
  );
}

async function bumpLocalVersion(tx: WriteTransaction) {
  const raw = await tx.get(REPLICACHE_META_LOCAL_VERSION_KEY);
  const parsed = v.safeParse(v.number(), raw);
  const currentVersion = parsed.success ? parsed.output : 0;

  await tx.set(REPLICACHE_META_LOCAL_VERSION_KEY, currentVersion + 1);
}

async function getOwnedCollectionOrThrow(tx: ReadTransaction, input: { userId: string; id: string }) {
  const existing = parseCollectionRecord(await tx.get(collectionKey(input.id)));
  if (!isOwnedByUser(existing, input.userId)) {
    throw new Error("Collection not found");
  }

  return existing;
}

async function getOwnedSheetOrThrow(tx: ReadTransaction, input: { userId: string; id: string }) {
  const existing = parseSheetRecord(await tx.get(sheetKey(input.id)));
  if (!isOwnedByUser(existing, input.userId)) {
    throw new Error("Sheet not found");
  }

  return existing;
}

async function getOwnedProblemOrThrow(tx: ReadTransaction, input: { userId: string; id: string }) {
  const existing = parseProblemRecord(await tx.get(problemKey(input.id)));
  if (!isOwnedByUser(existing, input.userId)) {
    throw new Error("Problem not found");
  }

  return existing;
}

async function collectionCreate(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(collectionCreateArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  if (args.parentPath !== "") {
    const parent = await findCollectionByPathForUser(tx, {
      userId,
      path: args.parentPath,
    });

    if (!parent) {
      throw new Error("Parent collection not found");
    }
  }

  const path = buildCollectionPath(args.parentPath, args.name);
  const conflicting = await findCollectionByPathForUser(tx, {
    userId,
    path,
  });

  if (conflicting) {
    throw new Error(`Collection path "${path}" already exists`);
  }

  await tx.set(
    collectionKey(args.id),
    assertCollectionRecord({
      id: args.id,
      userId,
      name: args.name,
      path,
      colorHue: args.colorHue,
      createdAt: args.createdAt,
    }),
  );

  await bumpLocalVersion(tx);
}

async function collectionUpdate(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(collectionUpdateArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  const existing = await getOwnedCollectionOrThrow(tx, {
    userId,
    id: args.id,
  });

  const patch: Partial<CollectionRecord> = {};
  let fromPath: string | null = null;
  let toPath: string | null = null;
  const pathUpdatePlan = planCollectionPathUpdate({
    existingName: existing.name,
    existingPath: existing.path,
    newName: args.newName,
    newParentPath: args.newParentPath,
  });

  if (pathUpdatePlan.hasPathUpdateInput) {
    if (args.newParentPath !== undefined && args.newParentPath !== "") {
      const parent = await findCollectionByPathForUser(tx, {
        userId,
        path: args.newParentPath,
      });

      if (!parent) {
        throw new Error("Parent collection not found");
      }
    }

    if (args.newName !== undefined) {
      patch.name = args.newName;
    }

    if (pathUpdatePlan.pathChanged) {
      const conflicting = await findCollectionByPathForUser(tx, {
        userId,
        path: pathUpdatePlan.nextPath,
      });

      if (conflicting && conflicting.id !== existing.id) {
        throw new Error(`Collection path "${pathUpdatePlan.nextPath}" already exists`);
      }

      fromPath = existing.path;
      toPath = pathUpdatePlan.nextPath;
      patch.path = pathUpdatePlan.nextPath;
    }
  }

  if (args.newColorHue !== undefined) {
    patch.colorHue = args.newColorHue;
  }

  if (Object.keys(patch).length === 0) {
    return;
  }

  const updated = assertCollectionRecord({ ...existing, ...patch });
  await tx.set(collectionKey(existing.id), updated);

  if (fromPath !== null && toPath !== null) {
    const collections = await listCollectionsForUser(tx, userId);
    for (const collection of collections) {
      if (collection.id === existing.id) {
        continue;
      }

      if (!isDescendantPath(collection.path, fromPath)) {
        continue;
      }

      const nextPath = replacePathPrefix(collection.path, fromPath, toPath);
      await tx.set(
        collectionKey(collection.id),
        assertCollectionRecord({
          ...collection,
          path: nextPath,
        }),
      );
    }
  }

  await bumpLocalVersion(tx);
}

async function collectionDelete(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(collectionDeleteArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  const target = await getOwnedCollectionOrThrow(tx, {
    userId,
    id: args.id,
  });

  if (target.path === "") {
    throw new Error("Root collection cannot be deleted");
  }

  const collections = await listCollectionsForUser(tx, userId);
  const subtreeCollections = collections.filter((collection) =>
    collection.path === target.path || isDescendantPath(collection.path, target.path)
  );
  const collectionIds = new Set(subtreeCollections.map((collection) => collection.id));

  const sheets = await listSheetsForUser(tx, userId);
  const sheetIdsToDelete = new Set(
    sheets
      .filter((sheet) => sheet.collectionId !== null && collectionIds.has(sheet.collectionId))
      .map((sheet) => sheet.id),
  );

  if (sheetIdsToDelete.size > 0) {
    const problems = await listProblemsForUser(tx, userId);
    for (const problem of problems) {
      if (sheetIdsToDelete.has(problem.sheetId)) {
        await tx.del(problemKey(problem.id));
      }
    }

    const uploads = await listUploadsForUser(tx, userId);
    for (const upload of uploads) {
      if (sheetIdsToDelete.has(upload.sheetId)) {
        await tx.del(uploadKey(upload.id));
      }
    }
  }

  for (const sheet of sheets) {
    if (sheetIdsToDelete.has(sheet.id)) {
      await tx.del(sheetKey(sheet.id));
    }
  }

  for (const collection of subtreeCollections) {
    await tx.del(collectionKey(collection.id));
  }

  await bumpLocalVersion(tx);
}

async function sheetCreate(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(sheetCreateArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  const parent = parseCollectionRecord(await tx.get(collectionKey(args.collectionId)));
  if (!isOwnedByUser(parent, userId)) {
    throw new Error("Collection not found");
  }

  const conflicting = await findConflictingSheetForUser({
    tx,
    userId,
    name: args.name,
    collectionId: args.collectionId,
  });

  if (conflicting) {
    throw new Error("Sheet name already exists in target collection");
  }

  await tx.set(
    sheetKey(args.id),
    assertSheetRecord({
      id: args.id,
      userId,
      name: args.name,
      slug: slugify(args.name),
      collectionId: args.collectionId,
      state: args.state,
      errorMessage: null,
      createdAt: args.createdAt,
    }),
  );

  await bumpLocalVersion(tx);
}

async function sheetUpdate(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(sheetUpdateArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  const existing = await getOwnedSheetOrThrow(tx, {
    userId,
    id: args.id,
  });

  if (args.newCollectionId !== undefined && args.newCollectionId !== null) {
    const nextCollection = parseCollectionRecord(await tx.get(collectionKey(args.newCollectionId)));
    if (!isOwnedByUser(nextCollection, userId)) {
      throw new Error("Collection not found");
    }
  }

  const effectiveCollectionId =
    args.newCollectionId !== undefined ? args.newCollectionId : existing.collectionId;

  if (args.newName !== undefined) {
    const conflicting = await findConflictingSheetForUser({
      tx,
      userId,
      name: args.newName,
      collectionId: effectiveCollectionId,
      excludeId: args.id,
    });

    if (conflicting) {
      throw new Error("Sheet name already exists in target collection");
    }
  }

  const patch: Partial<SheetRecord> = {};

  if (args.newName !== undefined) {
    patch.name = args.newName;
    patch.slug = slugify(args.newName);
  }

  if (args.newCollectionId !== undefined) {
    patch.collectionId = args.newCollectionId;
  }

  if (Object.keys(patch).length === 0) {
    return;
  }

  await tx.set(sheetKey(args.id), assertSheetRecord({ ...existing, ...patch }));
  await bumpLocalVersion(tx);
}

async function sheetDelete(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(sheetDeleteArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  await getOwnedSheetOrThrow(tx, {
    userId,
    id: args.id,
  });

  const problems = await listProblemsForUser(tx, userId);
  for (const problem of problems) {
    if (problem.sheetId === args.id) {
      await tx.del(problemKey(problem.id));
    }
  }

  const uploads = await listUploadsForUser(tx, userId);
  for (const upload of uploads) {
    if (upload.sheetId === args.id) {
      await tx.del(uploadKey(upload.id));
    }
  }

  await tx.del(sheetKey(args.id));
  await bumpLocalVersion(tx);
}

async function problemUpdateUserSolution(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(problemUpdateUserSolutionArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  const existing = await getOwnedProblemOrThrow(tx, {
    userId,
    id: args.id,
  });

  await tx.set(
    problemKey(args.id),
    assertProblemRecord({
      ...existing,
      userSolution: args.userSolution,
    }),
  );

  await bumpLocalVersion(tx);
}

async function problemUpdateUserDrawing(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(problemUpdateUserDrawingArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  const existing = await getOwnedProblemOrThrow(tx, {
    userId,
    id: args.id,
  });

  await tx.set(
    problemKey(args.id),
    assertProblemRecord({
      ...existing,
      userDrawing: args.userDrawing,
    }),
  );

  await bumpLocalVersion(tx);
}

async function problemUpdateInputMode(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(problemUpdateInputModeArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  const existing = await getOwnedProblemOrThrow(tx, {
    userId,
    id: args.id,
  });

  await tx.set(
    problemKey(args.id),
    assertProblemRecord({
      ...existing,
      lastInputMode: args.inputMode,
    }),
  );

  await bumpLocalVersion(tx);
}

function normalizeDrawingBoardHeight(raw: number) {
  return Math.max(360, Math.min(900, Math.round(raw)));
}

async function problemUpdateDrawingBoardHeight(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(problemUpdateDrawingBoardHeightArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  const existing = await getOwnedProblemOrThrow(tx, {
    userId,
    id: args.id,
  });

  await tx.set(
    problemKey(args.id),
    assertProblemRecord({
      ...existing,
      drawingBoardHeight: normalizeDrawingBoardHeight(args.drawingBoardHeight),
    }),
  );

  await bumpLocalVersion(tx);
}

async function settingsUpdate(tx: WriteTransaction, raw: unknown) {
  const args = v.parse(settingsUpdateArgsSchema, raw);
  const userId = getUserIdFromArgs(args);

  const patch = pickDefined({
    defaultInputMode: args.defaultInputMode,
    defaultHighlighting: args.defaultHighlighting,
  });

  if (!hasChanges(patch)) {
    return;
  }

  const existing =
    parseUserSettingsRecord(await tx.get(userSettingsKey(userId))) ??
    getDefaultUserSettings(userId);

  const updated = assertUserSettingsRecord(mergeUserSettings(existing, patch));

  await tx.set(userSettingsKey(userId), updated);
  await bumpLocalVersion(tx);
}

export const ulamMutators = {
  collectionCreate,
  collectionUpdate,
  collectionDelete,
  sheetCreate,
  sheetUpdate,
  sheetDelete,
  problemUpdateUserSolution,
  problemUpdateUserDrawing,
  problemUpdateInputMode,
  problemUpdateDrawingBoardHeight,
  settingsUpdate,
};

export type UlamMutators = typeof ulamMutators;

export function toCollectionRecord(input: {
  id: string;
  userId: string;
  name: string;
  path: string;
  colorHue: number;
  createdAt: number;
}) {
  return assertCollectionRecord(input);
}

export function toSheetRecord(input: {
  id: string;
  userId: string;
  name: string;
  slug: string;
  collectionId: string | null;
  state: SheetState;
  errorMessage: string | null;
  createdAt: number;
}) {
  return assertSheetRecord(input);
}

export function toProblemRecord(input: {
  id: string;
  userId: string;
  sheetId: string;
  sourceUploadId: string | null;
  sourceFileName: string;
  exerciseKey?: string | null;
  orderIndex?: number;
  statement: string;
  statementStructure?: JSONValue | null;
  state: ProblemState;
  errorMessage: string | null;
  userSolution: string | null;
  userDrawing: JSONValue | null;
  lastInputMode: SubmissionMode;
  drawingBoardHeight: number | null;
  agentSolution: string | null;
  hintSteps: string[] | null;
  createdAt: number;
}) {
  return assertProblemRecord({
    ...input,
    exerciseKey: input.exerciseKey ?? null,
    orderIndex: input.orderIndex ?? 0,
    statementStructure: input.statementStructure ?? null,
  });
}

export function toUploadRecord(input: {
  id: string;
  userId: string;
  sheetId: string;
  mimeType: string;
  fileName: string;
  createdAt: number;
}) {
  return assertUploadRecord(input);
}

export function toUserSettingsRecord(input: {
  userId: string;
  defaultInputMode: DefaultInputMode;
  defaultHighlighting: DefaultHighlightingMode;
}) {
  return assertUserSettingsRecord(input);
}
