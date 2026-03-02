import { and, eq } from "drizzle-orm";
import type { MutationV1, PatchOperation, PullResponseOKV1 } from "replicache";
import * as v from "valibot";
import {
  REPLICACHE_META_SERVER_VERSION_KEY,
  assertJsonValue,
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
import { getDb, schema } from "$lib/server/db";

function assertMutationUser(expectedUserId: string, mutationUserId: string) {
  if (expectedUserId !== mutationUserId) {
    throw new Error("Mutation user mismatch");
  }
}

export function isKnownMutationName(name: string): name is MutationName {
  return name in mutationArgSchemas;
}

export async function applyReplicacheMutationForUser(input: {
  userId: string;
  mutation: MutationV1;
}) {
  const { mutation, userId } = input;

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
      });
      return;
    }

    case "collectionUpdate": {
      const args = v.parse(collectionUpdateArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await updateCollectionForUser({
        userId,
        id: args.id,
        newName: args.newName,
        newColorHue: args.newColorHue,
      });
      return;
    }

    case "collectionDelete": {
      const args = v.parse(collectionDeleteArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await deleteCollectionForUser(userId, args.id);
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
      });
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
      });
      return;
    }

    case "sheetDelete": {
      const args = v.parse(sheetDeleteArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await deleteSheetForUser(userId, args.id);
      return;
    }

    case "problemUpdateUserSolution": {
      const args = v.parse(problemUpdateUserSolutionArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await updateProblemUserSolutionForUser({
        userId,
        id: args.id,
        userSolution: args.userSolution,
      });
      return;
    }

    case "problemUpdateUserDrawing": {
      const args = v.parse(problemUpdateUserDrawingArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await updateProblemUserDrawingForUser({
        userId,
        id: args.id,
        userDrawing: args.userDrawing,
      });
      return;
    }

    case "problemUpdateInputMode": {
      const args = v.parse(problemUpdateInputModeArgsSchema, mutation.args);
      assertMutationUser(userId, args.userId);

      await updateProblemInputModeForUser({
        userId,
        id: args.id,
        inputMode: args.inputMode,
      });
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
      });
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
        getDb(),
      );
      return;
    }

    default: {
      throw new Error(`Unsupported mutation ${mutation.name}`);
    }
  }
}

export async function getLastMutationIdForClient(input: {
  userId: string;
  clientId: string;
}) {
  const db = getDb();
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
}) {
  const db = getDb();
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

export async function getLastMutationIDChangesForUser(userId: string) {
  const db = getDb();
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

async function getReplicacheSnapshotForUser(userId: string) {
  const db = getDb();

  await ensureRootCollectionForUser(userId);

  const [collections, sheets, problems, uploads, userSettings] = await Promise.all([
    db.select().from(schema.collections).where(eq(schema.collections.userId, userId)),
    db.select().from(schema.sheets).where(eq(schema.sheets.userId, userId)),
    db.select().from(schema.problems).where(eq(schema.problems.userId, userId)),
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
    pulledAt: Date.now(),
    collections,
    sheets,
    problems,
    uploads,
    userSettings,
  };
}

export async function buildPullResponseForUser(
  userId: string,
): Promise<PullResponseOKV1> {
  const snapshot = await getReplicacheSnapshotForUser(userId);
  const userSettings = snapshot.userSettings;

  const patch: PatchOperation[] = [{ op: "clear" }];

  for (const collection of snapshot.collections) {
    patch.push({
      op: "put",
      key: collectionKey(collection.id),
      value: toCollectionRecord(collection),
    });
  }

  for (const sheet of snapshot.sheets) {
    patch.push({
      op: "put",
      key: sheetKey(sheet.id),
      value: toSheetRecord(sheet),
    });
  }

  for (const problem of snapshot.problems) {
    patch.push({
      op: "put",
      key: problemKey(problem.id),
      value: toProblemRecord({
        ...problem,
        userDrawing: assertJsonValue(problem.userDrawing),
      }),
    });
  }

  for (const upload of snapshot.uploads) {
    patch.push({
      op: "put",
      key: uploadKey(upload.id),
      value: toUploadRecord(upload),
    });
  }

  patch.push({
    op: "put",
    key: userSettingsKey(userId),
    value: toUserSettingsRecord(userSettings),
  });

  patch.push({
    op: "put",
    key: REPLICACHE_META_SERVER_VERSION_KEY,
    value: snapshot.pulledAt,
  });

  return {
    cookie: snapshot.pulledAt,
    lastMutationIDChanges: await getLastMutationIDChangesForUser(userId),
    patch,
  };
}
