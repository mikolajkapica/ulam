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
  notifyLocalChange,
  setLastSyncAt,
  setPendingCount,
  setSyncStatus,
  type SyncStatus,
} from "$lib/features/sync/client/state.svelte";

const REPLICACHE_PULL_INTERVAL_MS = 30_000;
const REPLICACHE_PUSH_DELAY_MS = 500;

let activeUserId: string | null = null;
let rep: Replicache<UlamMutators> | null = null;
let metaSubscriptionStop: (() => void) | null = null;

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

async function refreshPendingMutationCount() {
  if (!rep) {
    setPendingCount(0);
    return;
  }

  try {
    const pending = await rep.experimentalPendingMutations();
    setPendingCount(pending.length);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("Missing head main")) {
      setPendingCount(0);
      return;
    }

    console.error("[replicache] Failed to refresh pending mutation count", error);
  }
}

export async function updatePendingMutationCount() {
  await refreshPendingMutationCount();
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
      localVersion: await tx.get<number>(REPLICACHE_META_LOCAL_VERSION_KEY),
      serverVersion: await tx.get<number>(REPLICACHE_META_SERVER_VERSION_KEY),
    }),
    {
      onData: () => {
        notifyLocalChange();
        void refreshPendingMutationCount();
      },
      onError: (error) => {
        console.error("[replicache] meta subscription failed", error);
      },
    },
  );
}

async function closeReplicache() {
  stopMetaSubscription();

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
    void setStatus(syncing ? "syncing" : navigator.onLine ? "idle" : "offline");
    if (!syncing) {
      setLastSyncAt(Date.now());
      void refreshPendingMutationCount();
    }
  };

  instance.onOnlineChange = (online: boolean) => {
    void setStatus(online ? "idle" : "offline");
  };

  instance.onClientStateNotFound = () => {
    void syncNow(userId);
  };

  instance.getAuth = async () => {
    await handleAuthExpired(userId, new Error("Authentication required"));
    return null;
  };

  attachMetaSubscription(instance);

  return instance;
}

async function ensureReplicache(userId: string) {
  if (rep && activeUserId === userId) {
    return rep;
  }

  await closeReplicache();

  const instance = await createReplicacheForUser(userId);
  rep = instance;
  activeUserId = userId;

  return instance;
}

export async function syncNow(userId?: string) {
  const effectiveUserId = userId ?? activeUserId;
  if (!browser || !effectiveUserId) {
    return;
  }

  const instance = await ensureReplicache(effectiveUserId);

  if (!navigator.onLine) {
    await setStatus("offline");
    return;
  }

  await setStatus("syncing");

  try {
    await instance.push({ now: true });
    await instance.pull({ now: true });
    await refreshPendingMutationCount();
    setLastSyncAt(Date.now());
    await setStatus("idle");
  } catch (error) {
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
  attachListeners();

  void (async () => {
    await ensureReplicache(userId);
    await syncNow(userId);
  })();
}

export async function stopSync() {
  detachListeners();
  activeUserId = null;
  await closeReplicache();
  setPendingCount(0);
  await setStatus(navigator.onLine ? "idle" : "offline", null);
}

export async function mutateWithReplicache(
  mutate: (replicache: Replicache<UlamMutators>) => Promise<void>,
) {
  if (!activeUserId) {
    throw new Error("Cannot mutate before sync is started");
  }

  const instance = await ensureReplicache(activeUserId);
  await mutate(instance);
  await refreshPendingMutationCount();
}
