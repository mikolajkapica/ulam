import Dexie, { type Table } from "dexie";
import type {
  SyncMutationEnvelope,
  SyncSnapshotCollection,
  SyncSnapshotProblem,
  SyncSnapshotSheet,
  SyncSnapshotUpload,
  SyncSnapshotUserSettings,
} from "$lib/features/sync/types";

export type LocalCollection = SyncSnapshotCollection;
export type LocalSheet = SyncSnapshotSheet;
export type LocalProblem = SyncSnapshotProblem;
export type LocalUpload = SyncSnapshotUpload;
export type LocalUserSettings = SyncSnapshotUserSettings;

export type OutboxEntry = {
  id?: number;
  userId: string;
  mutationId: string;
  mutation: SyncMutationEnvelope["mutation"];
  createdAt: number;
  attempts: number;
  lastError: string | null;
};

export type SyncStateEntry = {
  userId: string;
  lastPulledAt: number;
};

class UlamOfflineDb extends Dexie {
  collections!: Table<LocalCollection, string>;
  sheets!: Table<LocalSheet, string>;
  problems!: Table<LocalProblem, string>;
  uploads!: Table<LocalUpload, string>;
  userSettings!: Table<LocalUserSettings, string>;
  outbox!: Table<OutboxEntry, number>;
  syncState!: Table<SyncStateEntry, string>;

  constructor() {
    super("ulam-offline");

    this.version(1).stores({
      collections: "id, userId, path",
      sheets: "id, userId, collectionId, slug",
      problems: "id, userId, sheetId",
      uploads: "id, userId, sheetId, createdAt",
      userSettings: "userId",
      outbox: "++id, userId, createdAt, mutationId",
      syncState: "userId",
    });
  }
}

export const offlineDb = new UlamOfflineDb();
