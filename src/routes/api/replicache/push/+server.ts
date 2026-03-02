import { error, json } from "@sveltejs/kit";
import type { RequestHandler } from "@sveltejs/kit";
import type { MutationV1 } from "replicache";
import * as v from "valibot";
import { REPLICACHE_SCHEMA_VERSION } from "$lib/mutators";
import {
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

function getUserIdOrThrow(locals: App.Locals) {
  const userId = locals.user?.id;
  if (!userId) {
    throw error(401, "Authentication required");
  }

  return userId;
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
      console.warn("[replicache] Unknown mutation. Skipping and advancing mutation ID.", {
        userId,
        clientId: nextMutation.clientID,
        mutationId: nextMutation.id,
        name: nextMutation.name,
      });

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
      console.error("[replicache] Mutation apply failed", {
        userId,
        clientId: nextMutation.clientID,
        mutationId: nextMutation.id,
        name: nextMutation.name,
        error: mutationError,
      });
    }

    await setLastMutationIdForClient({
      userId,
      clientId: nextMutation.clientID,
      lastMutationId: nextMutation.id,
    });
  }

  return json({});
};
