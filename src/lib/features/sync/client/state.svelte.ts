export type SyncStatus = "offline" | "idle" | "syncing" | "error";

export type SyncState = {
  status: SyncStatus;
  pendingCount: number;
  lastSyncAt: number | null;
  error: string | null;
  localVersion: number | null;
  serverVersion: number | null;
  changeVersion: number;
};

export const syncState = $state<SyncState>({
  status: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "idle",
  pendingCount: 0,
  lastSyncAt: null,
  error: null,
  localVersion: null,
  serverVersion: null,
  changeVersion: 0,
});

export function setSyncStatus(status: SyncStatus, error: string | null = null) {
  syncState.status = status;
  syncState.error = error;
}

export function setPendingCount(pendingCount: number) {
  syncState.pendingCount = pendingCount;
}

export function setLastSyncAt(lastSyncAt: number | null) {
  syncState.lastSyncAt = lastSyncAt;
}

export function setSyncMetaVersions(input: {
  localVersion: number | null;
  serverVersion: number | null;
}) {
  const hasChanged =
    syncState.localVersion !== input.localVersion ||
    syncState.serverVersion !== input.serverVersion;

  syncState.localVersion = input.localVersion;
  syncState.serverVersion = input.serverVersion;

  if (hasChanged) {
    syncState.changeVersion += 1;
  }

  return hasChanged;
}

export function clearSyncMetaVersions() {
  setSyncMetaVersions({
    localVersion: null,
    serverVersion: null,
  });
}
