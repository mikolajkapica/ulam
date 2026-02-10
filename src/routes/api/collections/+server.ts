import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import * as v from "valibot";
import { dbService } from "$lib/db";
import {
  CreateCollectionSchema,
  UpdateCollectionSchema,
  DeleteCollectionSchema,
} from "./schema";

export const GET: RequestHandler = async () => {
  try {
    const collections = await dbService.getCollectionsWithCounts();
    return json(collections);
  } catch (error) {
    console.error("Fetch collections error:", error);
    return json({ error: "Failed to fetch collections" }, { status: 500 });
  }
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const result = v.safeParse(CreateCollectionSchema, body);
    if (!result.success) {
      return json(
        { error: "Invalid request data", details: result.issues },
        { status: 400 },
      );
    }

    await dbService.insertCollection(result.output);
    return json({ ok: true });
  } catch (error) {
    console.error("Create collection error:", error);
    return json({ error: "Failed to create collection" }, { status: 500 });
  }
};

export const PUT: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const result = v.safeParse(UpdateCollectionSchema, body);
    if (!result.success) {
      return json(
        { error: "Invalid request data", details: result.issues },
        { status: 400 },
      );
    }

    const { id, name, color } = result.output;
    if (name) {
      await dbService.updateCollectionName(id, name);
    }
    if (color) {
      await dbService.updateCollectionColor(id, color);
    }
    return json({ ok: true });
  } catch (error) {
    console.error("Update collection error:", error);
    return json({ error: "Failed to update collection" }, { status: 500 });
  }
};

export const DELETE: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const result = v.safeParse(DeleteCollectionSchema, body);
    if (!result.success) {
      return json(
        { error: "Invalid request data", details: result.issues },
        { status: 400 },
      );
    }

    await dbService.deleteCollection(result.output.id);
    return json({ ok: true });
  } catch (error) {
    console.error("Delete collection error:", error);
    return json({ error: "Failed to delete collection" }, { status: 500 });
  }
};
