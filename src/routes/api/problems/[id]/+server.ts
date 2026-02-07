import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import * as v from "valibot";
import { dbService } from "$lib/db";
import { UpdateProblemSchema } from "../schema";

export const PATCH: RequestHandler = async ({ params, request }) => {
  try {
    const body = await request.json();
    const result = v.safeParse(UpdateProblemSchema, body);
    if (!result.success) {
      return json(
        { error: "Invalid request data", details: result.issues },
        { status: 400 },
      );
    }

    const { userSolution, agentSolution, hintSteps } = result.output;
    const { id } = params;

    if (userSolution !== undefined) {
      await dbService.updateProblemUserSolution(id, userSolution);
    }

    if (agentSolution !== undefined || hintSteps !== undefined) {
      await dbService.updateProblemAgentSolutionAndHints(
        id,
        agentSolution ?? "",
        hintSteps ?? "",
      );
    }

    return json({ ok: true });
  } catch (error) {
    console.error("Update problem error:", error);
    return json({ error: "Failed to update problem" }, { status: 500 });
  }
};
