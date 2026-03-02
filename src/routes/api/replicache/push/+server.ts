import { isHttpError, json } from "@sveltejs/kit";
import type { RequestHandler } from "@sveltejs/kit";
import type { MutationV1 } from "replicache";
import * as v from "valibot";
import {
  ReplicacheMutationClientError,
  applyReplicacheMutationForUser,
  getLastMutationIdForClient,
  isKnownMutationName,
  setLastMutationIdForClient,
} from "$lib/features/sync/server/replicache";
import {
  getReplicacheUserIdOrThrow,
  parseJsonBody,
  parsePayload,
  validateRequestVersions,
} from "$lib/features/sync/server/http";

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
  const userId = getReplicacheUserIdOrThrow(locals);

  const jsonBody = await parseJsonBody(request);
  if (!jsonBody.success) {
    return jsonBody.response;
  }

  const parsedPayload = parsePayload(pushRequestSchema, jsonBody.body, "push");
  if (!parsedPayload.success) {
    return parsedPayload.response;
  }

  const pushRequest = parsedPayload.output;
  const versionError = validateRequestVersions({
    requestVersion: pushRequest.pushVersion,
    expectedRequestVersion: 1,
    requestVersionType: "push",
    schemaVersion: pushRequest.schemaVersion,
  });
  if (versionError) {
    return versionError;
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
      const isLikelyClientStateMissingOnServer =
        lastMutationId === 0 && nextMutation.id > 1;
      if (isLikelyClientStateMissingOnServer) {
        console.warn(
          "[replicache] Client state not found on server. Requesting client reset.",
          {
            userId,
            clientId: nextMutation.clientID,
            expected: lastMutationId + 1,
            actual: nextMutation.id,
            name: nextMutation.name,
          },
        );

        return json({
          error: "ClientStateNotFound",
        });
      }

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
