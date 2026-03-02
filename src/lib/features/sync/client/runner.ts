import { browser } from "$app/environment";
import { toast } from "svelte-sonner";
import {
  applySyncMutations,
  getSyncSnapshot,
} from "$lib/features/sync/api.remote";
import {
  clearOutboxError,
  findFailedMutationReasons,
  getOutboxBatch,
  mapOutboxToMutationEnvelopes,
  markOutboxError,
  removeOutboxEntries,
  replaceSnapshotForUser,
  updatePendingCount,
} from "$lib/features/sync/client/repository";
import {
  clearRememberedUserId,
  rememberUserId,
} from "$lib/features/sync/client/session.svelte";
import {
  notifyLocalChange,
  setLastSyncAt,
  setPendingCount,
  setSyncStatus,
  type SyncStatus,
} from "$lib/features/sync/client/state.svelte";

const SYNC_INTERVAL_MS = 30_000;
const MAX_BACKOFF_MS = 60_000;

let activeUserId: string | null = null;
let started = false;
let syncInterval: ReturnType<typeof setInterval> | null = null;
let syncInFlight = false;
let retryBackoffMs = 1_000;
let retryTimeout: ReturnType<typeof setTimeout> | null = null;

type SyncPhase = "flushOutbox" | "pullSnapshot";

type RejectedMutationInfo = {
  mutationId: string;
  reason: string;
};

export type SyncRunnerCallbacks = {
  onRejectedMutations?: (input: {
    userId: string;
    rejected: RejectedMutationInfo[];
  }) => void | Promise<void>;
  onAuthExpired?: (input: {
    userId: string;
    error: unknown;
  }) => void | Promise<void>;
  onStatusChange?: (input: {
    status: SyncStatus;
    error: string | null;
  }) => void | Promise<void>;
};

let runnerCallbacks: SyncRunnerCallbacks = {};

export function setSyncRunnerCallbacks(callbacks: SyncRunnerCallbacks = {}) {
  runnerCallbacks = callbacks;
}

export function clearSyncRunnerCallbacks() {
  runnerCallbacks = {};
}

function getErrorDetails(error: unknown) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
      cause: error.cause,
    };
  }

  return {
    name: "UnknownError",
    message: String(error),
    stack: undefined as string | undefined,
    cause: undefined as unknown,
  };
}

async function runCallback<T>(input: {
  name: string;
  callback: ((payload: T) => void | Promise<void>) | undefined;
  payload: T;
}) {
  if (!input.callback) {
    return;
  }

  try {
    await input.callback(input.payload);
  } catch (callbackError) {
    console.error("[sync] Runner callback failed", {
      callbackName: input.name,
      ...getErrorDetails(callbackError),
    });
  }
}

function isAuthRequiredError(error: unknown) {
  const details = getErrorDetails(error);
  const message = details.message ?? "";
  if (message.includes("Authentication required")) {
    return true;
  }

  // Some errors are serialized JSON strings: {"message":"Authentication required"}
  try {
    const parsed = JSON.parse(message) as { message?: unknown } | null;
    return typeof parsed?.message === "string"
      ? parsed.message.includes("Authentication required")
      : false;
  } catch {
    return false;
  }
}

function logSyncFailure(input: {
  userId: string;
  phase: SyncPhase;
  retryInMs: number;
  error: unknown;
}) {
  const details = getErrorDetails(input.error);
  console.error("[sync] Sync failed", {
    userId: input.userId,
    phase: input.phase,
    retryInMs: input.retryInMs,
    online: navigator.onLine,
    ...details,
  });
}

function getDeviceId() {
  if (!browser) {
    return "server";
  }

  const key = "ulam-device-id";
  const existing = localStorage.getItem(key);
  if (existing) {
    return existing;
  }

  const next = crypto.randomUUID();
  localStorage.setItem(key, next);
  return next;
}

async function setStatus(status: SyncStatus, error: string | null = null) {
  setSyncStatus(status, error);
  await runCallback({
    name: "onStatusChange",
    callback: runnerCallbacks.onStatusChange,
    payload: { status, error },
  });
}

async function refreshPendingCount(userId: string) {
  const pendingCount = await updatePendingCount(userId);
  setPendingCount(pendingCount);
}

function clearRetryTimeout() {
  if (retryTimeout) {
    clearTimeout(retryTimeout);
    retryTimeout = null;
  }
}

function scheduleRetry(userId: string) {
  clearRetryTimeout();
  const delay = retryBackoffMs;
  retryBackoffMs = Math.min(MAX_BACKOFF_MS, retryBackoffMs * 2);
  console.info("[sync] Scheduling retry", {
    userId,
    delayMs: delay,
    nextBackoffMs: retryBackoffMs,
  });

  retryTimeout = setTimeout(() => {
    void syncNow(userId);
  }, delay);
}

async function handleRejectedMutations(input: {
  userId: string;
  rejected: RejectedMutationInfo[];
}) {
  if (input.rejected.length === 0) {
    return;
  }

  console.warn("[sync] Rejected outbox mutations", input);

  const firstError = input.rejected[0]?.reason;
  if (firstError) {
    toast.error(firstError);
  }

  await runCallback({
    name: "onRejectedMutations",
    callback: runnerCallbacks.onRejectedMutations,
    payload: input,
  });
}

async function flushOutboxForUser(userId: string) {
  while (true) {
    const batch = await getOutboxBatch(userId, 20, { includeErrored: false });
    if (batch.length === 0) {
      break;
    }

    const deviceId = getDeviceId();
    const envelopes = mapOutboxToMutationEnvelopes(batch);
    const response = await applySyncMutations({
      deviceId,
      mutations: envelopes,
    });

    const byMutationId = new Map(batch.map((entry) => [entry.mutationId, entry]));
    const doneIds: number[] = [];

    for (const result of response.results) {
      const source = byMutationId.get(result.mutationId);
      if (!source || !source.id) {
        continue;
      }

      if (result.status === "applied" || result.status === "duplicate") {
        doneIds.push(source.id);
        await clearOutboxError(source);
        continue;
      }

      const reason = result.reason ?? "Mutation rejected";
      await markOutboxError(source, reason);
    }

    await removeOutboxEntries(doneIds);

    const failed = findFailedMutationReasons(response.results);
    await handleRejectedMutations({
      userId,
      rejected: failed.map((item) => ({
        mutationId: item.mutationId,
        reason: item.reason ?? "Mutation rejected",
      })),
    });
  }

  await refreshPendingCount(userId);
}

async function pullSnapshotForUser(userId: string) {
  const snapshot = await getSyncSnapshot();
  await replaceSnapshotForUser(userId, snapshot);
  notifyLocalChange();
  setLastSyncAt(Date.now());
}

export async function syncNow(userId?: string) {
  const effectiveUserId = userId ?? activeUserId;
  if (!browser || !effectiveUserId) {
    return;
  }

  if (!navigator.onLine) {
    await setStatus("offline");
    return;
  }

  if (syncInFlight) {
    return;
  }

  syncInFlight = true;
  await setStatus("syncing");

  let phase: SyncPhase = "flushOutbox";
  try {
    await flushOutboxForUser(effectiveUserId);
    phase = "pullSnapshot";
    await pullSnapshotForUser(effectiveUserId);
    retryBackoffMs = 1_000;
    await setStatus("idle");
  } catch (error) {
    if (isAuthRequiredError(error)) {
      clearRememberedUserId();
      stopSync();
      await runCallback({
        name: "onAuthExpired",
        callback: runnerCallbacks.onAuthExpired,
        payload: {
          userId: effectiveUserId,
          error,
        },
      });
      await setStatus("idle", null);
      return;
    }

    const details = getErrorDetails(error);
    const message = details.message || "Sync failed";
    await setStatus("error", message);
    logSyncFailure({
      userId: effectiveUserId,
      phase,
      retryInMs: retryBackoffMs,
      error,
    });
    scheduleRetry(effectiveUserId);
  } finally {
    syncInFlight = false;
  }
}

function handleOnline() {
  if (!activeUserId) {
    return;
  }

  void syncNow(activeUserId);
}

function handleVisibilityChange() {
  if (!activeUserId || document.hidden) {
    return;
  }

  void syncNow(activeUserId);
}

function stopSyncInternal() {
  if (!browser) {
    return;
  }

  window.removeEventListener("online", handleOnline);
  document.removeEventListener("visibilitychange", handleVisibilityChange);

  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }

  clearRetryTimeout();
  started = false;
}

export function stopSync() {
  stopSyncInternal();
  activeUserId = null;
}

export function startSync(userId: string) {
  if (!browser) {
    return;
  }

  rememberUserId(userId);

  if (started && activeUserId === userId) {
    return;
  }

  stopSyncInternal();

  activeUserId = userId;
  started = true;

  window.addEventListener("online", handleOnline);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  syncInterval = setInterval(() => {
    if (!activeUserId) {
      return;
    }

    void syncNow(activeUserId);
  }, SYNC_INTERVAL_MS);

  void refreshPendingCount(userId);
  void syncNow(userId);
}
