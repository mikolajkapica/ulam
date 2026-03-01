import * as v from "valibot";
import { command, query } from "$app/server";
import { error } from "@sveltejs/kit";
import { getUser } from "$lib/server/context";
import { syncMutationEnvelopeSchema } from "$lib/features/sync/types";
import {
  applySyncMutationsForUser,
  getSyncSnapshotForUser,
} from "$lib/features/sync/server/service";

export const getSyncSnapshot = query(async () => {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return getSyncSnapshotForUser(user.id);
});

export const applySyncMutations = command(
  v.object({
    deviceId: v.string(),
    mutations: v.array(syncMutationEnvelopeSchema),
  }),
  async ({ deviceId, mutations }) => {
    const user = getUser();
    if (!user) {
      throw error(401, "Authentication required");
    }

    return applySyncMutationsForUser({
      userId: user.id,
      deviceId,
      mutations,
    });
  },
);
