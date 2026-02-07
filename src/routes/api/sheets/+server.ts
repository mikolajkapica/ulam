import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import * as v from "valibot";
import { dbService } from "$lib/db";
import { CreateSheetSchema } from "./schema";

export const GET: RequestHandler = async () => {
  try {
    const sheets = await dbService.getSheets();
    return json(sheets);
  } catch (error) {
    console.error("Fetch sheets error:", error);
    return json({ error: "Failed to fetch sheets" }, { status: 500 });
  }
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const result = v.safeParse(CreateSheetSchema, body);
    if (!result.success) {
      return json(
        { error: "Invalid request data", details: result.issues },
        { status: 400 },
      );
    }

    await dbService.insertSheet(result.output);
    return json({ ok: true });
  } catch (error) {
    console.error("Create sheet error:", error);
    return json({ error: "Failed to create sheet" }, { status: 500 });
  }
};
