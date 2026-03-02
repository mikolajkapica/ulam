import type {
  SyncMutationEnvelope,
  SyncMutationResult,
} from "$lib/features/sync/types";
import {
  type OutboxEntry,
  offlineDb,
} from "$lib/features/sync/client/db";

export async function enqueueMutation(input: {
  userId: string;
  mutation: SyncMutationEnvelope["mutation"];
}) {
  const mutationId = crypto.randomUUID();
  await offlineDb.outbox.add({
    userId: input.userId,
    mutationId,
    mutation: input.mutation,
    createdAt: Date.now(),
    attempts: 0,
    lastError: null,
  });

  return mutationId;
}

export async function getPendingOutboxCount(userId: string) {
  return offlineDb.outbox.where("userId").equals(userId).count();
}

export async function getOutboxBatch(
  userId: string,
  limit = 20,
  options: {
    includeErrored?: boolean;
  } = {},
) {
  const includeErrored = options.includeErrored ?? true;
  const items = await offlineDb.outbox.where("userId").equals(userId).sortBy("createdAt");
  const filtered = includeErrored ? items : items.filter((item) => item.lastError === null);

  return filtered.slice(0, limit);
}

export async function removeOutboxEntries(ids: number[]) {
  if (ids.length === 0) {
    return;
  }

  await offlineDb.outbox.bulkDelete(ids);
}

export async function markOutboxError(entry: OutboxEntry, reason: string) {
  if (!entry.id) {
    return;
  }

  await offlineDb.outbox.update(entry.id, {
    attempts: entry.attempts + 1,
    lastError: reason,
  });
}

export async function clearOutboxError(entry: OutboxEntry) {
  if (!entry.id) {
    return;
  }

  await offlineDb.outbox.update(entry.id, {
    lastError: null,
  });
}

export function mapOutboxToMutationEnvelopes(entries: OutboxEntry[]) {
  return entries.map((entry) => ({
    mutationId: entry.mutationId,
    mutation: entry.mutation,
  }));
}

export function findFailedMutationReasons(results: SyncMutationResult[]) {
  return results.filter((result) => result.status === "rejected");
}

export async function updatePendingCount(userId: string) {
  return getPendingOutboxCount(userId);
}
