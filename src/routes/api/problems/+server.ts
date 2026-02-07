import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import * as v from "valibot";
import { dbService } from "$lib/db";
import { CreateProblemsSchema } from "./schema";

export const GET: RequestHandler = async ({ url }) => {
  try {
    const sheetId = url.searchParams.get("sheetId");
    if (!sheetId) {
      return json({ error: "sheetId is required" }, { status: 400 });
    }

    const problems = await dbService.getProblemsBySheetId(sheetId);
    return json(problems);
  } catch (error) {
    console.error("Fetch problems error:", error);
    return json({ error: "Failed to fetch problems" }, { status: 500 });
  }
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const result = v.safeParse(CreateProblemsSchema, body);
    if (!result.success) {
      return json(
        { error: "Invalid request data", details: result.issues },
        { status: 400 },
      );
    }

    await dbService.insertProblems(result.output);
    return json({ ok: true });
  } catch (error) {
    console.error("Create problems error:", error);
    return json({ error: "Failed to create problems" }, { status: 500 });
  }
};
