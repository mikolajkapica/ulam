export type SyncStatus = "offline" | "idle" | "syncing" | "error";

export type SyncState = {
  status: SyncStatus;
  pendingCount: number;
  lastSyncAt: number | null;
  error: string | null;
};

export const syncState = $state<SyncState>({
  status: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "idle",
  pendingCount: 0,
  lastSyncAt: null,
  error: null,
});

export const localChangeTick = $state({ value: 0 });

export function notifyLocalChange() {
  localChangeTick.value += 1;
}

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
