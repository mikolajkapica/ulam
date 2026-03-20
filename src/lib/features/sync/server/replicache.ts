import { and, eq } from "drizzle-orm";
import type {
  Cookie,
  MutationV1,
  PatchOperation,
  PullResponseOKV1,
} from "replicache";
import * as v from "valibot";
import {
  REPLICACHE_META_SERVER_VERSION_KEY,
  collectionCreateArgsSchema,
  collectionDeleteArgsSchema,
  collectionKey,
  collectionUpdateArgsSchema,
  mutationArgSchemas,
  problemKey,
  problemUpdateDrawingBoardHeightArgsSchema,
  problemUpdateInputModeArgsSchema,
  problemUpdateUserDrawingArgsSchema,
  problemUpdateUserSolutionArgsSchema,
  sheetCreateArgsSchema,
  sheetDeleteArgsSchema,
  sheetKey,
  sheetUpdateArgsSchema,
  settingsUpdateArgsSchema,
  toCollectionRecord,
  toProblemRecord,
  toSheetRecord,
  toUploadRecord,
  toUserSettingsRecord,
  uploadKey,
  userSettingsKey,
  type MutationName,
} from "$lib/mutators";
import { sanitizePersistedDrawing } from "$lib/features/problems/shared/drawing-payload";
import {
  createCollectionForUser,
  deleteCollectionForUser,
  updateCollectionForUser,
} from "$lib/features/collections/server/service";
import {
  updateProblemDrawingBoardHeightForUser,
  updateProblemInputModeForUser,
  updateProblemUserDrawingForUser,
  updateProblemUserSolutionForUser,
} from "$lib/features/problems/server/service";
import {
  createSheetForUser,
  deleteSheetForUser,
  updateSheetForUser,
} from "$lib/features/sheets/server/service";
import {
  getOrDefaultUserSettingsByUserId,
  updateUserSettingsByUserId,
} from "$lib/features/settings/server/service";
import { ensureRootCollectionForUser } from "$lib/features/sync/server/root-collection";
import {
  getDb,
  schema,
  type AppDbExecutor,
} from "$lib/server/db";

const COOKIE_HASH_PREFIX = "snapshot";
const COOKIE_MUTATIONS_HASH_SEGMENT = "mutations";
const SERVER_VERSION_HASH_PREFIX_LENGTH = 12;

type ReplicacheSnapshotCookie = Readonly<{
  order: number;
  hash: string;
}>;

export class ReplicacheMutationClientError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ReplicacheMutationClientError";
  }
}

function assertMutationUser(expectedUserId: string, mutationUserId: string) {
  if (expectedUserId !== mutationUserId) {
    throw new ReplicacheMutationClientError("Mutation user mismatch");
  }
}

export function isKnownMutationName(name: string): name is MutationName {
  return name in mutationArgSchemas;
}

export async function applyReplicacheMutationForUser(input: {
  userId: string;
  mutation: MutationV1;
  db?: AppDbExecutor;
}) {
  const { mutation, userId } = input;
  const db = input.db ?? getDb();

  switch (mutation.name) {
    case "collectionCreate": {
      const args = v.parse(collectionCreateArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await createCollectionForUser({
        userId,
        id: args.id,
        name: args.name,
        parentPath: args.parentPath,
        colorHue: args.colorHue,
        createdAt: args.createdAt,
      }, db);
      return;
    }

    case "collectionUpdate": {
      const args = v.parse(collectionUpdateArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await updateCollectionForUser({
        userId,
        id: args.id,
        newName: args.newName,
        newParentPath: args.newParentPath,
        newColorHue: args.newColorHue,
      }, db);
      return;
    }

    case "collectionDelete": {
      const args = v.parse(collectionDeleteArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await deleteCollectionForUser(userId, args.id, db);
      return;
    }

    case "sheetCreate": {
      const args = v.parse(sheetCreateArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await createSheetForUser({
        userId,
        id: args.id,
        name: args.name,
        collectionId: args.collectionId,
        state: args.state,
        createdAt: args.createdAt,
      }, db);
      return;
    }

    case "sheetUpdate": {
      const args = v.parse(sheetUpdateArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await updateSheetForUser({
        userId,
        id: args.id,
        newCollectionId: args.newCollectionId,
        newName: args.newName,
      }, db);
      return;
    }

    case "sheetDelete": {
      const args = v.parse(sheetDeleteArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await deleteSheetForUser(userId, args.id, db);
      return;
    }

    case "problemUpdateUserSolution": {
      const args = v.parse(problemUpdateUserSolutionArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await updateProblemUserSolutionForUser({
        userId,
        id: args.id,
        userSolution: args.userSolution,
      }, db);
      return;
    }

    case "problemUpdateUserDrawing": {
      const args = v.parse(problemUpdateUserDrawingArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await updateProblemUserDrawingForUser({
        userId,
        id: args.id,
        userDrawing: args.userDrawing,
      }, db);
      return;
    }

    case "problemUpdateInputMode": {
      const args = v.parse(problemUpdateInputModeArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await updateProblemInputModeForUser({
        userId,
        id: args.id,
        inputMode: args.inputMode,
      }, db);
      return;
    }

    case "problemUpdateDrawingBoardHeight": {
      const args = v.parse(
        problemUpdateDrawingBoardHeightArgsSchema,
        mutation.args,
      );
      assertMutationUser(userId, args.userId);

      await updateProblemDrawingBoardHeightForUser({
        userId,
        id: args.id,
        drawingBoardHeight: args.drawingBoardHeight,
      }, db);
      return;
    }

    case "settingsUpdate": {
      const args = v.parse(settingsUpdateArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await updateUserSettingsByUserId(
        userId,
        {
          defaultInputMode: args.defaultInputMode,
          defaultHighlighting: args.defaultHighlighting,
        },
        db,
      );
      return;
    }

    default: {
      throw new ReplicacheMutationClientError(
        `Unsupported mutation ${mutation.name}`,
      );
    }
  }
}

export async function getLastMutationIdForClient(input: {
  userId: string;
  clientId: string;
  db?: AppDbExecutor;
}) {
  const db = input.db ?? getDb();
  const row = await db
    .select({ lastMutationId: schema.replicacheClients.lastMutationId })
    .from(schema.replicacheClients)
    .where(
      and(
        eq(schema.replicacheClients.userId, input.userId),
        eq(schema.replicacheClients.clientId, input.clientId),
      ),
    )
    .get();

  return row?.lastMutationId ?? 0;
}

export async function setLastMutationIdForClient(input: {
  userId: string;
  clientId: string;
  lastMutationId: number;
  db?: AppDbExecutor;
}) {
  const db = input.db ?? getDb();
  await db
    .insert(schema.replicacheClients)
    .values({
      userId: input.userId,
      clientId: input.clientId,
      lastMutationId: input.lastMutationId,
      updatedAt: Date.now(),
    })
    .onConflictDoUpdate({
      target: [
        schema.replicacheClients.userId,
        schema.replicacheClients.clientId,
      ],
      set: {
        lastMutationId: input.lastMutationId,
        updatedAt: Date.now(),
      },
    });
}

export async function getLastMutationIDChangesForUser(
  userId: string,
  db: AppDbExecutor = getDb(),
) {
  const rows = await db
    .select({
      clientId: schema.replicacheClients.clientId,
      lastMutationId: schema.replicacheClients.lastMutationId,
    })
    .from(schema.replicacheClients)
    .where(eq(schema.replicacheClients.userId, userId));

  return Object.fromEntries(
    rows.map((row) => [row.clientId, row.lastMutationId]),
  );
}

async function getReplicacheSnapshotForUser(
  userId: string,
  db: AppDbExecutor = getDb(),
) {
  await ensureRootCollectionForUser(userId, db);

  const [collections, sheets, problems, uploads, userSettings] =
    await Promise.all([
      db
        .select()
        .from(schema.collections)
        .where(eq(schema.collections.userId, userId)),
      db.select().from(schema.sheets).where(eq(schema.sheets.userId, userId)),
      db
        .select()
        .from(schema.problems)
        .where(eq(schema.problems.userId, userId)),
      db
        .select({
          id: schema.uploads.id,
          userId: schema.uploads.userId,
          sheetId: schema.uploads.sheetId,
          mimeType: schema.uploads.mimeType,
          fileName: schema.uploads.fileName,
          createdAt: schema.uploads.createdAt,
        })
        .from(schema.uploads)
        .where(eq(schema.uploads.userId, userId)),
      getOrDefaultUserSettingsByUserId(userId, db),
    ]);

  return {
    collections: sortById(collections),
    sheets: sortById(sheets),
    problems: sortById(problems),
    uploads: sortById(uploads),
    userSettings,
  };
}

export async function buildPullResponseForUser(input: {
  userId: string;
  cookie: unknown;
}): Promise<PullResponseOKV1> {
  const { snapshot, lastMutationIDChanges } = await getDb().transaction(
    async (tx) => ({
      snapshot: await getReplicacheSnapshotForUser(input.userId, tx),
      lastMutationIDChanges: await getLastMutationIDChangesForUser(
        input.userId,
        tx,
      ),
    }),
  );
  const userSettings = snapshot.userSettings;

  const collectionRecords = snapshot.collections.map((collection) =>
    toCollectionRecord(collection),
  );
  const sheetRecords = snapshot.sheets.map((sheet) => toSheetRecord(sheet));
  const problemRecords = snapshot.problems.map((problem) =>
    toProblemRecord({
      ...problem,
      userDrawing: sanitizePersistedDrawing(problem.userDrawing),
    }),
  );
  const uploadRecords = snapshot.uploads.map((upload) =>
    toUploadRecord(upload),
  );
  const userSettingsRecord = toUserSettingsRecord(userSettings);

  const cookie = await createSnapshotCookie(
    {
      collections: collectionRecords,
      sheets: sheetRecords,
      problems: problemRecords,
      uploads: uploadRecords,
      userSettings: userSettingsRecord,
    },
    lastMutationIDChanges,
    input.cookie,
  );

  if (cookiesEqual(input.cookie, cookie)) {
    return {
      cookie,
      lastMutationIDChanges: {},
      patch: [],
    };
  }

  const previousCookieHashes = parseSnapshotCookieHashes(input.cookie);
  const nextCookieHashes = parseSnapshotCookieHashes(cookie);
  const hasSnapshotChanged =
    !previousCookieHashes ||
    !nextCookieHashes ||
    previousCookieHashes.snapshotHash !== nextCookieHashes.snapshotHash;
  if (!hasSnapshotChanged) {
    return {
      cookie,
      lastMutationIDChanges,
      patch: [],
    };
  }

  const patch: PatchOperation[] = [{ op: "clear" }];

  for (const collection of collectionRecords) {
    patch.push({
      op: "put",
      key: collectionKey(collection.id),
      value: collection,
    });
  }

  for (const sheet of sheetRecords) {
    patch.push({
      op: "put",
      key: sheetKey(sheet.id),
      value: sheet,
    });
  }

  for (const problem of problemRecords) {
    patch.push({
      op: "put",
      key: problemKey(problem.id),
      value: problem,
    });
  }

  for (const upload of uploadRecords) {
    patch.push({
      op: "put",
      key: uploadKey(upload.id),
      value: upload,
    });
  }

  patch.push({
    op: "put",
    key: userSettingsKey(input.userId),
    value: userSettingsRecord,
  });

  patch.push({
    op: "put",
    key: REPLICACHE_META_SERVER_VERSION_KEY,
    value: hashToServerVersion(cookie.hash),
  });

  return {
    cookie,
    lastMutationIDChanges,
    patch,
  };
}

function compareStrings(a: string, b: string) {
  if (a < b) {
    return -1;
  }

  if (a > b) {
    return 1;
  }

  return 0;
}

function sortById<T extends { id: string }>(rows: readonly T[]) {
  return [...rows].sort((left, right) => compareStrings(left.id, right.id));
}

function stableStringify(value: unknown): string {
  if (value === null) {
    return "null";
  }

  switch (typeof value) {
    case "string":
    case "number":
    case "boolean":
      return JSON.stringify(value);

    case "object": {
      if (Array.isArray(value)) {
        return `[${value.map((item) => stableStringify(item)).join(",")}]`;
      }

      const entries = Object.entries(value)
        .filter(([, entryValue]) => entryValue !== undefined)
        .sort(([leftKey], [rightKey]) => compareStrings(leftKey, rightKey));

      const serializedEntries = entries.map(
        ([key, entryValue]) =>
          `${JSON.stringify(key)}:${stableStringify(entryValue)}`,
      );

      return `{${serializedEntries.join(",")}}`;
    }

    default:
      throw new Error(`Unsupported JSON value type: ${typeof value}`);
  }
}

async function sha256Hex(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function createSnapshotCookie(
  snapshot: Record<string, unknown>,
  lastMutationIDChanges: Record<string, number>,
  previousCookie: unknown,
): Promise<ReplicacheSnapshotCookie> {
  const serializedSnapshot = stableStringify(snapshot);
  const snapshotHash = await sha256Hex(serializedSnapshot);
  const serializedLastMutationIDChanges = stableStringify(lastMutationIDChanges);
  const lastMutationIDChangesHash = await sha256Hex(
    serializedLastMutationIDChanges,
  );
  const hash = `${COOKIE_HASH_PREFIX}:${snapshotHash}:${COOKIE_MUTATIONS_HASH_SEGMENT}:${lastMutationIDChangesHash}`;

  const previousSnapshotCookie = parseSnapshotCookie(previousCookie);
  if (previousSnapshotCookie && previousSnapshotCookie.hash === hash) {
    return previousSnapshotCookie;
  }

  const previousOrder = parseCookieOrder(previousCookie);
  const order = Math.max(
    typeof previousOrder === "number" ? previousOrder + 1 : 0,
    Date.now(),
  );

  return {
    order,
    hash,
  };
}

function hashToServerVersion(hash: string): number {
  const [, snapshotHash = hash] = hash.split(":");
  const serverVersion = Number.parseInt(
    snapshotHash.slice(0, SERVER_VERSION_HASH_PREFIX_LENGTH),
    16,
  );

  return Number.isNaN(serverVersion) ? 0 : serverVersion;
}

function cookiesEqual(left: unknown, right: Cookie) {
  const leftCookie = parseSnapshotCookie(left);
  const rightCookie = parseSnapshotCookie(right);
  if (leftCookie && rightCookie) {
    return (
      leftCookie.order === rightCookie.order &&
      leftCookie.hash === rightCookie.hash
    );
  }

  if (
    typeof left === "number" &&
    typeof right === "number" &&
    Number.isFinite(left) &&
    Number.isFinite(right)
  ) {
    return left === right;
  }

  return false;
}

function parseCookieOrder(cookie: unknown): number | null {
  if (typeof cookie === "number" && Number.isFinite(cookie)) {
    return cookie;
  }

  const snapshotCookie = parseSnapshotCookie(cookie);
  if (snapshotCookie) {
    return snapshotCookie.order;
  }

  return null;
}

function parseSnapshotCookie(cookie: unknown): ReplicacheSnapshotCookie | null {
  if (!cookie || typeof cookie !== "object") {
    return null;
  }

  const maybeOrder = (cookie as { order?: unknown }).order;
  const maybeHash = (cookie as { hash?: unknown }).hash;

  if (typeof maybeOrder !== "number" || !Number.isFinite(maybeOrder)) {
    return null;
  }

  if (typeof maybeHash !== "string") {
    return null;
  }

  return {
    order: maybeOrder,
    hash: maybeHash,
  };
}

function parseSnapshotCookieHashes(cookie: unknown): {
  snapshotHash: string;
  mutationsHash: string | null;
} | null {
  const snapshotCookie = parseSnapshotCookie(cookie);
  if (!snapshotCookie) {
    return null;
  }

  const hashParts = snapshotCookie.hash.split(":");
  if (hashParts.length !== 2 && hashParts.length !== 4) {
    return null;
  }

  const [hashPrefix, snapshotHash, mutationsSegment, mutationsHash] = hashParts;
  if (hashPrefix !== COOKIE_HASH_PREFIX || !snapshotHash) {
    return null;
  }

  if (hashParts.length === 2) {
    return {
      snapshotHash,
      mutationsHash: null,
    };
  }

  if (
    mutationsSegment !== COOKIE_MUTATIONS_HASH_SEGMENT ||
    !mutationsHash
  ) {
    return null;
  }

  return {
    snapshotHash,
    mutationsHash,
  };
}
