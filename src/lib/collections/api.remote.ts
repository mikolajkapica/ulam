import * as v from "valibot";
import { query, command } from "$app/server";
import { dbService } from "$lib/server/db";

export const getCollections = query(async () => {
  return dbService.getCollectionsWithCounts();
});

export const createCollection = command(
  v.object({
    id: v.string(),
    name: v.string(),
    color: v.string(),
    createdAt: v.number(),
  }),
  async (input) => {
    await dbService.insertCollection(input);
    getCollections().refresh();
  },
);

export const updateCollection = command(
  v.object({
    id: v.string(),
    name: v.optional(v.string()),
    color: v.optional(v.string()),
  }),
  async ({ id, name, color }) => {
    if (name) await dbService.updateCollectionName(id, name);
    if (color) await dbService.updateCollectionColor(id, color);
    getCollections().refresh();
  },
);

export const deleteCollection = command(
  v.object({ id: v.string() }),
  async ({ id }) => {
    await dbService.deleteCollection(id);
    getCollections().refresh();
  },
);
