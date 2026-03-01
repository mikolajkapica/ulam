import * as v from "valibot";
import { command, query } from "$app/server";
import { getAuthenticatedUserOrThrow } from "$lib/server/context";
import { syncMutationEnvelopeSchema } from "$lib/features/sync/types";
import {
  applySyncMutationsForUser,
  getSyncSnapshotForUser,
} from "$lib/features/sync/server/service";

export const getSyncSnapshot = query(async () => {
  const user = getAuthenticatedUserOrThrow();

  return getSyncSnapshotForUser(user.id);
});

export const applySyncMutations = command(
  v.object({
    deviceId: v.string(),
    mutations: v.array(syncMutationEnvelopeSchema),
  }),
  async ({ deviceId, mutations }) => {
    const user = getAuthenticatedUserOrThrow();

    return applySyncMutationsForUser({
      userId: user.id,
      deviceId,
      mutations,
    });
  },
);
