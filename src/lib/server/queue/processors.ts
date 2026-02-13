import * as v from "valibot";
import { getDb, schema } from "$lib/server/db";
import { eq } from "drizzle-orm";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";
import type { ExtractJob, SolveJob } from "./types";
import { enqueueJob } from "./producer";

const EXTRACT_PROMPT = (name: string) =>
  `Extract all exercises from "${name}".`;

export async function processExtractJob(
  job: ExtractJob,
  queue: Queue,
  uploads: R2Bucket,
) {
  const db = getDb();
  const { sheetId, mimeType, fileName } = job;

  try {
    await db
      .update(schema.sheets)
      .set({ state: "processing" })
      .where(eq(schema.sheets.id, sheetId));

    // Read file data from R2
    const object = await uploads.get(sheetId);
    if (!object) {
      throw new Error(`File data not found for sheet: ${sheetId}`);
    }
    const fileData = await object.text();

    let problems: Array<{ id: string; statement: string }>;

    if (env.MOCK_AI === "true") {
      problems = [
        {
          id: `mock-${crypto.randomUUID()}`,
          statement: "What is $2+2$?",
        },
        {
          id: `mock-${crypto.randomUUID()}`,
          statement: "Solve for $x$: $x^2 - 4 = 0$",
        },
      ];
    } else {
      const base64Data = fileData.includes(",")
        ? fileData.split(",")[1]
        : fileData;

      const validated = await structuredLLMCall({
        prompt: EXTRACT_PROMPT(fileName || "document"),
        imageData: base64Data,
        mimeType,
        schema: v.object({
          problems: v.array(
            v.object({
              id: v.string(),
              statement: v.string(),
            }),
          ),
        }),
      });

      problems = validated.problems;
    }

    // Create problems in pending state
    if (problems.length > 0) {
      await db.insert(schema.problems).values(
        problems.map((p) => ({
          id: p.id,
          sheetId,
          statement: p.statement,
          state: "pending",
          userSolution: null,
          agentSolution: null,
          hintSteps: null,
          createdAt: Date.now(),
        })),
      );

      // Enqueue solve jobs for each problem
      for (const problem of problems) {
        await enqueueJob(queue, {
          type: "solve",
          problemId: problem.id,
          statement: problem.statement,
        });
      }
    }

    await db
      .update(schema.sheets)
      .set({ state: "ready" })
      .where(eq(schema.sheets.id, sheetId));
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    await db
      .update(schema.sheets)
      .set({
        state: "failed",
        errorMessage,
      })
      .where(eq(schema.sheets.id, sheetId));
    throw error;
  }
}

const SOLVE_PROMPT = (statement: string) => `
Provide a detailed solution and progressive hints for this problem.
Problem: ${statement}`;

export async function processSolveJob(job: SolveJob) {
  const db = getDb();
  const { problemId, statement } = job;

  try {
    await db
      .update(schema.problems)
      .set({ state: "solving" })
      .where(eq(schema.problems.id, problemId));

    let solution: string;
    let hintSteps: string[];

    if (env.MOCK_AI === "true") {
      solution = `Mock solution for: ${statement.slice(0, 50)}${statement.length > 50 ? "..." : ""}`;
      hintSteps = [
        "First, consider the basic principles involved.",
        "Then, apply the relevant formulas.",
        "Finally, verify your result.",
      ];
    } else {
      const validated = await structuredLLMCall({
        prompt: SOLVE_PROMPT(statement),
        schema: v.object({
          solution: v.string(),
          hintSteps: v.array(v.string()),
        }),
      });

      solution = validated.solution;
      hintSteps = validated.hintSteps;
    }

    await db
      .update(schema.problems)
      .set({
        agentSolution: solution,
        hintSteps: JSON.stringify(hintSteps),
        state: "solved",
      })
      .where(eq(schema.problems.id, problemId));
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    await db
      .update(schema.problems)
      .set({
        state: "failed",
        errorMessage,
      })
      .where(eq(schema.problems.id, problemId));
    throw error;
  }
}
