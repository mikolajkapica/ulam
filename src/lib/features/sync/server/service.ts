import { and, eq } from "drizzle-orm";
import type {
  SyncMutationEnvelope,
  SyncMutationResult,
  SyncSnapshot,
} from "$lib/features/sync/types";
import { getDb, schema } from "$lib/server/db";
import { ensureRootCollectionForUser } from "$lib/features/sync/server/root-collection";
import {
  createCollectionForUser,
  deleteCollectionForUser,
  updateCollectionForUser,
} from "$lib/features/collections/server/service";
import {
  createSheetForUser,
  deleteSheetForUser,
  updateSheetForUser,
} from "$lib/features/sheets/server/service";
import {
  updateProblemDrawingBoardHeightForUser,
  updateProblemInputModeForUser,
  updateProblemUserDrawingForUser,
  updateProblemUserSolutionForUser,
} from "$lib/features/problems/server/service";
import {
  getOrDefaultUserSettingsByUserId,
  updateUserSettingsByUserId,
} from "$lib/features/settings/server/service";

async function tryMarkMutationApplied(input: {
  userId: string;
  deviceId: string;
  mutationId: string;
}) {
  const db = getDb();
  const appliedAt = Date.now();

  await db
    .insert(schema.appliedMutations)
    .values({
      userId: input.userId,
      deviceId: input.deviceId,
      mutationId: input.mutationId,
      appliedAt,
    })
    .onConflictDoNothing({
      target: [
        schema.appliedMutations.userId,
        schema.appliedMutations.deviceId,
        schema.appliedMutations.mutationId,
      ],
    });

  const row = await db
    .select({ appliedAt: schema.appliedMutations.appliedAt })
    .from(schema.appliedMutations)
    .where(
      and(
        eq(schema.appliedMutations.userId, input.userId),
        eq(schema.appliedMutations.deviceId, input.deviceId),
        eq(schema.appliedMutations.mutationId, input.mutationId),
      ),
    )
    .get();

  return row?.appliedAt === appliedAt;
}

async function clearMutationMarker(input: {
  userId: string;
  deviceId: string;
  mutationId: string;
}) {
  const db = getDb();
  await db
    .delete(schema.appliedMutations)
    .where(
      and(
        eq(schema.appliedMutations.userId, input.userId),
        eq(schema.appliedMutations.deviceId, input.deviceId),
        eq(schema.appliedMutations.mutationId, input.mutationId),
      ),
    );
}

export async function getSyncSnapshotForUser(userId: string): Promise<SyncSnapshot> {
  const db = getDb();

  await ensureRootCollectionForUser(userId);

  const [collections, sheets, problems, uploads, settings] = await Promise.all([
    db
      .select()
      .from(schema.collections)
      .where(eq(schema.collections.userId, userId)),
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
    userSettings: settings,
  };
}

async function applyMutation(input: {
  userId: string;
  mutation: SyncMutationEnvelope["mutation"];
}) {
  const { userId, mutation } = input;

  switch (mutation.type) {
    case "collection.create": {
      await createCollectionForUser({
        userId,
        id: mutation.payload.id,
        name: mutation.payload.name,
        parentPath: mutation.payload.parentPath,
        colorHue: mutation.payload.colorHue,
        createdAt: mutation.payload.createdAt,
      });
      return;
    }

    case "collection.update": {
      await updateCollectionForUser({
        userId,
        id: mutation.payload.id,
        newName: mutation.payload.newName,
        newColorHue: mutation.payload.newColorHue,
      });
      return;
    }

    case "collection.delete": {
      await deleteCollectionForUser(userId, mutation.payload.id);
      return;
    }

    case "sheet.create": {
      await createSheetForUser({
        userId,
        id: mutation.payload.id,
        name: mutation.payload.name,
        collectionId: mutation.payload.collectionId,
        state: mutation.payload.state,
        createdAt: mutation.payload.createdAt,
      });
      return;
    }

    case "sheet.update": {
      await updateSheetForUser({
        userId,
        id: mutation.payload.id,
        newCollectionId: mutation.payload.newCollectionId,
        newName: mutation.payload.newName,
      });
      return;
    }

    case "sheet.delete": {
      await deleteSheetForUser(userId, mutation.payload.id);
      return;
    }

    case "problem.updateUserSolution": {
      await updateProblemUserSolutionForUser({
        userId,
        id: mutation.payload.id,
        userSolution: mutation.payload.userSolution,
      });
      return;
    }

    case "problem.updateUserDrawing": {
      await updateProblemUserDrawingForUser({
        userId,
        id: mutation.payload.id,
        userDrawing: mutation.payload.userDrawing,
      });
      return;
    }

    case "problem.updateInputMode": {
      await updateProblemInputModeForUser({
        userId,
        id: mutation.payload.id,
        inputMode: mutation.payload.inputMode,
      });
      return;
    }

    case "problem.updateDrawingBoardHeight": {
      await updateProblemDrawingBoardHeightForUser({
        userId,
        id: mutation.payload.id,
        drawingBoardHeight: mutation.payload.drawingBoardHeight,
      });
      return;
    }

    case "settings.update": {
      await updateUserSettingsByUserId(
        userId,
        {
          defaultInputMode: mutation.payload.defaultInputMode,
          defaultHighlighting: mutation.payload.defaultHighlighting,
        },
        getDb(),
      );
      return;
    }

    default: {
      const exhaustiveCheck: never = mutation;
      throw new Error(`Unsupported mutation type: ${String(exhaustiveCheck)}`);
    }
  }
}

function getErrorMessage(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "body" in error &&
    typeof (error as { body?: unknown }).body === "object" &&
    (error as { body?: { message?: unknown } }).body?.message
  ) {
    const message = (error as { body?: { message?: unknown } }).body?.message;
    if (typeof message === "string") {
      return message;
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown mutation error";
}

export async function applySyncMutationsForUser(input: {
  userId: string;
  deviceId: string;
  mutations: SyncMutationEnvelope[];
}) {
  const results: SyncMutationResult[] = [];

  for (const envelope of input.mutations) {
    const accepted = await tryMarkMutationApplied({
      userId: input.userId,
      deviceId: input.deviceId,
      mutationId: envelope.mutationId,
    });

    if (!accepted) {
      results.push({
        mutationId: envelope.mutationId,
        status: "duplicate",
      });
      continue;
    }

    try {
      await applyMutation({ userId: input.userId, mutation: envelope.mutation });
      results.push({
        mutationId: envelope.mutationId,
        status: "applied",
      });
    } catch (err) {
      await clearMutationMarker({
        userId: input.userId,
        deviceId: input.deviceId,
        mutationId: envelope.mutationId,
      });

      results.push({
        mutationId: envelope.mutationId,
        status: "rejected",
        reason: getErrorMessage(err),
      });
    }
  }

  return { results };
}
