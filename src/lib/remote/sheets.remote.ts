import * as v from "valibot";
import { query, command } from "$app/server";
import { dbService } from "$lib/db";

export const getStandaloneSheets = query(async () => {
  return dbService.getStandaloneSheetsWithCounts();
});

export const getSheetsInCollection = query(v.string(), async (collectionId) => {
  return dbService.getSheetsInCollectionWithCounts(collectionId);
});

export const createSheet = command(
  v.object({
    id: v.string(),
    name: v.string(),
    collectionId: v.optional(v.nullable(v.string())),
    createdAt: v.number(),
  }),
  async (input) => {
    await dbService.insertSheet(input);
    if (input.collectionId) {
      getSheetsInCollection(input.collectionId).refresh();
    } else {
      getStandaloneSheets().refresh();
    }
  },
);

export const updateSheet = command(
  v.object({
    id: v.string(),
    name: v.optional(v.string()),
    collectionId: v.optional(v.nullable(v.string())),
    prevCollectionId: v.optional(v.nullable(v.string())),
  }),
  async ({ id, name, collectionId, prevCollectionId }) => {
    if (name !== undefined) await dbService.updateSheetName(id, name);
    if (collectionId !== undefined)
      await dbService.updateSheetCollection(id, collectionId);
    getStandaloneSheets().refresh();
    if (prevCollectionId) getSheetsInCollection(prevCollectionId).refresh();
    if (collectionId) getSheetsInCollection(collectionId).refresh();
  },
);

export const deleteSheet = command(
  v.object({
    id: v.string(),
    collectionId: v.optional(v.nullable(v.string())),
  }),
  async ({ id, collectionId }) => {
    await dbService.deleteSheet(id);
    getStandaloneSheets().refresh();
    if (collectionId) getSheetsInCollection(collectionId).refresh();
  },
);
