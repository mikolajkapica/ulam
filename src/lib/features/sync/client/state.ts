import { writable } from "svelte/store";

export type SyncStatus = "offline" | "idle" | "syncing" | "error";

export type SyncState = {
  status: SyncStatus;
  pendingCount: number;
  lastSyncAt: number | null;
  error: string | null;
};

export const syncState = writable<SyncState>({
  status: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "idle",
  pendingCount: 0,
  lastSyncAt: null,
  error: null,
});

export const localChangeTick = writable(0);

export function notifyLocalChange() {
  localChangeTick.update((value) => value + 1);
}
