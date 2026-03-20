import { browser } from "$app/environment";
import { Replicache } from "replicache";
import {
  REPLICACHE_META_LOCAL_VERSION_KEY,
  REPLICACHE_META_SERVER_VERSION_KEY,
  REPLICACHE_SCHEMA_VERSION,
  ulamMutators,
  type UlamMutators,
} from "$lib/mutators";
import {
  clearRememberedUserId,
  rememberUserId,
} from "$lib/features/sync/client/session.svelte";
import {
  clearSyncMetaVersions,
  setLastSyncAt,
  setSyncMetaVersions,
  setPendingCount,
  setSyncStatus,
  type SyncStatus,
} from "$lib/features/sync/client/state.svelte";

const REPLICACHE_PULL_INTERVAL_MS = 30_000;
const REPLICACHE_PUSH_DELAY_MS = 500;

let activeUserId: string | null = null;
let desiredUserId: string | null = null;
let rep: Replicache<UlamMutators> | null = null;
let metaSubscriptionStop: (() => void) | null = null;
let syncInProgress = false;
let suppressPendingRefreshUntilMetaChange = false;
let syncGeneration = 0;
let lifecycleQueue = Promise.resolve();

class SyncLifecycleAbortError extends Error {
  constructor() {
    super("Sync lifecycle changed");
    this.name = "SyncLifecycleAbortError";
  }
}

function toNullableVersion(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

function isMissingHeadMainError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("Missing head main");
}

export type SyncRunnerCallbacks = {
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

async function runCallback<T>(input: {
  callback: ((payload: T) => void | Promise<void>) | undefined;
  payload: T;
}) {
  if (!input.callback) {
    return;
  }

  try {
    await input.callback(input.payload);
  } catch (callbackError) {
    console.error("[replicache] runner callback failed", callbackError);
  }
}

async function setStatus(status: SyncStatus, error: string | null = null) {
  setSyncStatus(status, error);
  await runCallback({
    callback: runnerCallbacks.onStatusChange,
    payload: { status, error },
  });
}

export function getReplicache() {
  return rep;
}

export function getActiveReplicacheUserId() {
  return activeUserId;
}

function queueLifecycleTask<T>(task: () => Promise<T>) {
  const nextTask = lifecycleQueue.then(task, task);
  lifecycleQueue = nextTask.then(
    () => undefined,
    () => undefined,
  );

  return nextTask;
}

function assertActiveGeneration(expectedGeneration: number) {
  if (expectedGeneration !== syncGeneration) {
    throw new SyncLifecycleAbortError();
  }
}

async function refreshPendingMutationCount(input: { force?: boolean } = {}) {
  if (!rep) {
    setPendingCount(0);
    return;
  }

  if (suppressPendingRefreshUntilMetaChange && !input.force) {
    return;
  }

  try {
    const pending = await rep.experimentalPendingMutations();
    suppressPendingRefreshUntilMetaChange = false;
    setPendingCount(pending.length);
  } catch (error) {
    if (isMissingHeadMainError(error)) {
      suppressPendingRefreshUntilMetaChange = true;
      setPendingCount(0);
      return;
    }

    console.error("[replicache] Failed to refresh pending mutation count", error);
  }
}

function stopMetaSubscription() {
  if (!metaSubscriptionStop) {
    return;
  }

  metaSubscriptionStop();
  metaSubscriptionStop = null;
}

function attachMetaSubscription(instance: Replicache<UlamMutators>) {
  stopMetaSubscription();

  metaSubscriptionStop = instance.subscribe(
    async (tx) => ({
      localVersion: toNullableVersion(
        await tx.get<number>(REPLICACHE_META_LOCAL_VERSION_KEY),
      ),
      serverVersion: toNullableVersion(
        await tx.get<number>(REPLICACHE_META_SERVER_VERSION_KEY),
      ),
    }),
    {
      onData: (meta) => {
        const hasMetaChanged = setSyncMetaVersions(meta);
        if (hasMetaChanged) {
          suppressPendingRefreshUntilMetaChange = false;
          void refreshPendingMutationCount({ force: true });
        }
      },
      onError: (error) => {
        if (isMissingHeadMainError(error)) {
          return;
        }

        console.error("[replicache] meta subscription failed", error);
      },
    },
  );
}

async function closeReplicache() {
  stopMetaSubscription();
  activeUserId = null;
  syncInProgress = false;
  suppressPendingRefreshUntilMetaChange = false;
  clearSyncMetaVersions();
  setPendingCount(0);

  if (!rep) {
    return;
  }

  const closing = rep;
  rep = null;
  await closing.close();
}

async function handleAuthExpired(userId: string, error: unknown) {
  clearRememberedUserId();
  await runCallback({
    callback: runnerCallbacks.onAuthExpired,
    payload: { userId, error },
  });
  await stopSync();
}

async function createReplicacheForUser(userId: string) {
  const instance = new Replicache({
    name: `ulam-${userId}`,
    schemaVersion: REPLICACHE_SCHEMA_VERSION,
    pushURL: "/api/replicache/push",
    pullURL: "/api/replicache/pull",
    pullInterval: REPLICACHE_PULL_INTERVAL_MS,
    pushDelay: REPLICACHE_PUSH_DELAY_MS,
    mutators: ulamMutators,
  });

  instance.onSync = (syncing: boolean) => {
    syncInProgress = syncing;
    void setStatus(syncing ? "syncing" : instance.online ? "idle" : "offline");

    if (!syncing) {
      setLastSyncAt(Date.now());
      void refreshPendingMutationCount({ force: true });
    }
  };

  instance.onOnlineChange = (online: boolean) => {
    void setStatus(online ? (syncInProgress ? "syncing" : "idle") : "offline");

    if (online) {
      void refreshPendingMutationCount({ force: true });
    }
  };

  instance.onClientStateNotFound = () => {
    if (typeof location !== "undefined") {
      location.reload();
      return;
    }

    void (async () => {
      const expectedGeneration = syncGeneration;

      try {
        await closeReplicache();
        await ensureReplicache(userId, expectedGeneration);
      } catch (error) {
        if (!(error instanceof SyncLifecycleAbortError)) {
          console.error("[replicache] client recovery failed", error);
        }
      }
    })();
  };

  instance.getAuth = async () => {
    await handleAuthExpired(userId, new Error("Authentication required"));
    return null;
  };

  attachMetaSubscription(instance);

  return instance;
}

async function ensureReplicache(
  userId: string,
  expectedGeneration = syncGeneration,
) {
  return queueLifecycleTask(async () => {
    assertActiveGeneration(expectedGeneration);

    if (rep && activeUserId === userId) {
      return rep;
    }

    await closeReplicache();
    assertActiveGeneration(expectedGeneration);

    const instance = await createReplicacheForUser(userId);
    if (expectedGeneration !== syncGeneration) {
      await instance.close();
      throw new SyncLifecycleAbortError();
    }

    rep = instance;
    activeUserId = userId;

    return instance;
  });
}

export async function syncNow(
  userId?: string,
  expectedGeneration = syncGeneration,
) {
  const effectiveUserId = userId ?? activeUserId;
  if (!browser || !effectiveUserId) {
    return;
  }

  let instance: Replicache<UlamMutators>;
  try {
    instance = await ensureReplicache(effectiveUserId, expectedGeneration);
    assertActiveGeneration(expectedGeneration);
  } catch (error) {
    if (error instanceof SyncLifecycleAbortError) {
      return;
    }

    throw error;
  }

  if (!navigator.onLine) {
    await setStatus("offline");
    return;
  }

  await setStatus("syncing");

  try {
    await instance.push({ now: true });
    await instance.pull({ now: true });
    assertActiveGeneration(expectedGeneration);
    await refreshPendingMutationCount({ force: true });
    setLastSyncAt(Date.now());
    await setStatus(instance.online ? "idle" : "offline");
  } catch (error) {
    if (error instanceof SyncLifecycleAbortError) {
      return;
    }

    const message = error instanceof Error ? error.message : String(error);

    if (message.includes("Authentication required") || message.includes("401")) {
      await handleAuthExpired(effectiveUserId, error);
      return;
    }

    await setStatus("error", message);
    console.error("[replicache] syncNow failed", error);
  }
}

function handleOnline() {
  if (!activeUserId) {
    return;
  }

  void syncNow(activeUserId);
}

function handleOffline() {
  void setStatus("offline");
}

function handleVisibilityChange() {
  if (!activeUserId || document.hidden) {
    return;
  }

  void syncNow(activeUserId);
}

let listenersAttached = false;

function attachListeners() {
  if (!browser || listenersAttached) {
    return;
  }

  window.addEventListener("online", handleOnline);
  window.addEventListener("offline", handleOffline);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  listenersAttached = true;
}

function detachListeners() {
  if (!browser || !listenersAttached) {
    return;
  }

  window.removeEventListener("online", handleOnline);
  window.removeEventListener("offline", handleOffline);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  listenersAttached = false;
}

export function startSync(userId: string) {
  if (!browser) {
    return;
  }

  rememberUserId(userId);
  desiredUserId = userId;
  const expectedGeneration = ++syncGeneration;
  attachListeners();

  void (async () => {
    try {
      await ensureReplicache(userId, expectedGeneration);
      await syncNow(userId, expectedGeneration);
    } catch (error) {
      if (!(error instanceof SyncLifecycleAbortError)) {
        console.error("[replicache] startSync failed", error);
      }
    }
  })();
}

export async function stopSync() {
  const expectedGeneration = ++syncGeneration;
  desiredUserId = null;
  detachListeners();
  await queueLifecycleTask(async () => {
    if (expectedGeneration !== syncGeneration) {
      return;
    }

    await closeReplicache();
  });

  if (expectedGeneration !== syncGeneration) {
    return;
  }

  await setStatus(
    typeof navigator !== "undefined" && navigator.onLine ? "idle" : "offline",
    null,
  );
}

export async function mutateWithReplicache(
  input: {
    userId: string;
    mutate: (replicache: Replicache<UlamMutators>) => Promise<void>;
  },
) {
  if (desiredUserId !== input.userId && activeUserId !== input.userId) {
    throw new Error("Cannot mutate before sync is started for this user");
  }

  const expectedGeneration = syncGeneration;
  const instance = await ensureReplicache(input.userId, expectedGeneration);
  assertActiveGeneration(expectedGeneration);

  if (activeUserId !== input.userId) {
    throw new Error("Sync switched users before mutation completed");
  }

  await input.mutate(instance);
}
