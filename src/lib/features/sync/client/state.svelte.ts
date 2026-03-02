type SyncStatus = "offline" | "idle" | "syncing" | "error";

type SyncState = {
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
