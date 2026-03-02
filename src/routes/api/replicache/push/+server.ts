import { error, isHttpError, json } from "@sveltejs/kit";
import type { RequestHandler } from "@sveltejs/kit";
import type { MutationV1 } from "replicache";
import * as v from "valibot";
import { REPLICACHE_SCHEMA_VERSION } from "$lib/mutators";
import {
  ReplicacheMutationClientError,
  applyReplicacheMutationForUser,
  getLastMutationIdForClient,
  isKnownMutationName,
  setLastMutationIdForClient,
} from "$lib/features/sync/server/replicache";

const mutationSchema = v.object({
  id: v.number(),
  name: v.string(),
  args: v.unknown(),
  timestamp: v.number(),
  clientID: v.string(),
});

const pushRequestSchema = v.object({
  pushVersion: v.number(),
  schemaVersion: v.string(),
  profileID: v.string(),
  clientGroupID: v.string(),
  mutations: v.array(mutationSchema),
});

const PERMANENT_MUTATION_HTTP_ERROR_STATUSES = new Set([
  400, 401, 403, 404, 409, 422,
]);

function getUserIdOrThrow(locals: App.Locals) {
  const userId = locals.user?.id;
  if (!userId) {
    throw error(401, "Authentication required");
  }

  return userId;
}

function isPermanentMutationError(errorValue: unknown) {
  if (errorValue instanceof ReplicacheMutationClientError) {
    return true;
  }

  if (errorValue instanceof v.ValiError) {
    return true;
  }

  if (isHttpError(errorValue)) {
    return PERMANENT_MUTATION_HTTP_ERROR_STATUSES.has(errorValue.status);
  }

  return false;
}

export const POST: RequestHandler = async ({ request, locals }) => {
  const userId = getUserIdOrThrow(locals);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = v.safeParse(pushRequestSchema, body);
  if (!parsed.success) {
    return json({ error: "Invalid push payload" }, { status: 400 });
  }

  const pushRequest = parsed.output;

  if (pushRequest.pushVersion !== 1) {
    return json({
      error: "VersionNotSupported",
      versionType: "push",
    });
  }

  if (pushRequest.schemaVersion !== REPLICACHE_SCHEMA_VERSION) {
    return json({
      error: "VersionNotSupported",
      versionType: "schema",
    });
  }

  for (const mutation of pushRequest.mutations) {
    const nextMutation = mutation as MutationV1;
    const lastMutationId = await getLastMutationIdForClient({
      userId,
      clientId: nextMutation.clientID,
    });

    if (nextMutation.id < lastMutationId + 1) {
      continue;
    }

    if (nextMutation.id > lastMutationId + 1) {
      console.warn("[replicache] Mutation arrived out of order", {
        userId,
        clientId: nextMutation.clientID,
        expected: lastMutationId + 1,
        actual: nextMutation.id,
        name: nextMutation.name,
      });
      continue;
    }

    if (!isKnownMutationName(nextMutation.name)) {
      console.warn(
        "[replicache] Unknown mutation. Skipping and advancing mutation ID.",
        {
          userId,
          clientId: nextMutation.clientID,
          mutationId: nextMutation.id,
          name: nextMutation.name,
        },
      );

      await setLastMutationIdForClient({
        userId,
        clientId: nextMutation.clientID,
        lastMutationId: nextMutation.id,
      });
      continue;
    }

    try {
      await applyReplicacheMutationForUser({
        userId,
        mutation: nextMutation,
      });
    } catch (mutationError) {
      if (isPermanentMutationError(mutationError)) {
        console.warn(
          "[replicache] Permanent mutation error. Advancing mutation ID.",
          {
            userId,
            clientId: nextMutation.clientID,
            mutationId: nextMutation.id,
            name: nextMutation.name,
            error: mutationError,
          },
        );

        await setLastMutationIdForClient({
          userId,
          clientId: nextMutation.clientID,
          lastMutationId: nextMutation.id,
        });
        continue;
      }

      console.error(
        "[replicache] Transient mutation failure. Returning non-200.",
        {
          userId,
          clientId: nextMutation.clientID,
          mutationId: nextMutation.id,
          name: nextMutation.name,
          error: mutationError,
        },
      );

      return json(
        {
          error: "MutationApplyFailed",
        },
        { status: 500 },
      );
    }

    await setLastMutationIdForClient({
      userId,
      clientId: nextMutation.clientID,
      lastMutationId: nextMutation.id,
    });
  }

  return json({});
};
