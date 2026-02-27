import * as v from "valibot";
import { getDb, schema } from "$lib/server/db";
import { and, asc, eq } from "drizzle-orm";
import { PROBLEM_STATE } from "$lib/features/problems/problem-state";
import { SHEET_STATE } from "$lib/features/sheets/sheet-state";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";
import { bytesToBase64 } from "$lib/utils";

const MAX_RETRIES = 2;
const D1_MAX_BIND_PARAMETERS = 100;
const PROBLEM_INSERT_BIND_PARAMS_PER_ROW = 12;
const PROBLEM_INSERT_BATCH_SIZE = Math.max(
  1,
  Math.floor(D1_MAX_BIND_PARAMETERS / PROBLEM_INSERT_BIND_PARAMS_PER_ROW),
);
type BackgroundRunner = (task: Promise<void>) => Promise<void>;

const EXTRACT_PROMPT = (name: string) =>
  `Extract all exercises from "${name}". Each numbered exercise (e.g. "Zad. 1", "Zad. 2") is ONE problem — keep all sub-parts (a), (b), (c) etc. together as a single statement. Do NOT split sub-parts into separate problems.

IMPORTANT: Use LaTeX math notation with dollar signs for all mathematical expressions in the extracted statements:
- Use $...$ for inline math (e.g., $x^2 + y^2 = z^2$)
- Use $$...$$ for display math (e.g., $$\\sum_{i=1}^n i = \\frac{n(n+1)}{2}$$)`;

const SOLVE_PROMPT = (statement: string) => `
Provide a detailed solution and progressive hints for this problem.

Format your response using Markdown:
- Use **bold** for emphasis
- Use bullet points or numbered lists where appropriate
- Use code blocks for any code or algorithms
- Use LaTeX math notation with dollar signs for all mathematical expressions:
  - Use $...$ for inline math (e.g., $x^2 + y^2 = z^2$)
  - Use $$...$$ for display math (e.g., $$\\sum_{i=1}^n i = \\frac{n(n+1)}{2}$$)

Problem: ${statement}`;

export async function processSheetExtraction(
  sheetId: string,
  uploads: R2Bucket,
  userId: string,
  uploadId?: string,
  runInBackground?: BackgroundRunner,
) {
  const db = getDb();
  const scheduleTask: BackgroundRunner =
    runInBackground ??
    (async (task: Promise<void>) => {
      await task;
    });

  try {
    const uploadWhere = uploadId
      ? and(
          eq(schema.uploads.userId, userId),
          eq(schema.uploads.sheetId, sheetId),
          eq(schema.uploads.id, uploadId),
        )
      : and(
          eq(schema.uploads.userId, userId),
          eq(schema.uploads.sheetId, sheetId),
        );

    // Get upload info from database
    const uploadRecords = await db
      .select()
      .from(schema.uploads)
      .where(uploadWhere)
      .orderBy(asc(schema.uploads.createdAt));

    if (uploadRecords.length === 0) {
      throw new Error(`Upload record not found for sheet: ${sheetId}`);
    }

    for (const uploadRecord of uploadRecords) {
      // Read file data from R2
      const object = await uploads.get(uploadRecord.r2Key);
      if (!object) {
        throw new Error(
          `File data not found in R2 for key: ${uploadRecord.r2Key}`,
        );
      }
      // Read binary from R2 and convert to base64
      const base64Data = bytesToBase64(
        new Uint8Array(await object.arrayBuffer()),
      );

      const { mimeType, fileName } = uploadRecord;

      let problems: Array<{ id: string; statement: string }>;

      if (env.MOCK_AI === "true") {
        // Simulate processing delay
        await new Promise((resolve) => setTimeout(resolve, 4000));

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
        const validated = await structuredLLMCall({
          prompt: EXTRACT_PROMPT(fileName || "document"),
          imageData: base64Data,
          mimeType,
          schema: v.array(v.object({ statement: v.string() })),
          traceFeature: "sheet_extraction",
          traceUserId: userId,
          traceMeta: {
            sheetId,
            uploadId: uploadRecord.id,
            fileName: fileName || null,
            mimeType,
          },
        });

        problems = validated.map((p) => ({
          id: crypto.randomUUID(),
          statement: p.statement,
        }));
      }

      // Create problems in pending state (batch to stay under D1's 100 bind parameter limit)
      if (problems.length > 0) {
        for (let i = 0; i < problems.length; i += PROBLEM_INSERT_BATCH_SIZE) {
          await db.insert(schema.problems).values(
            problems.slice(i, i + PROBLEM_INSERT_BATCH_SIZE).map((p) => ({
              id: p.id,
              userId,
              sheetId,
              sourceUploadId: uploadRecord.id,
              sourceFileName: uploadRecord.fileName,
              statement: p.statement,
              state: PROBLEM_STATE.PENDING,
              userSolution: null,
              agentSolution: null,
              hintSteps: null,
              createdAt: Date.now(),
            })),
          );
        }

        // Ensure solving tasks are attached to runtime background handling in production.
        for (const problem of problems) {
          void scheduleTask(
            processProblemSolving(problem.id, problem.statement, userId),
          ).catch((taskError) => {
            console.error("Failed to schedule problem solving task", taskError);
          });
        }
      }
    }

    await db
      .update(schema.sheets)
      .set({ state: SHEET_STATE.READY })
      .where(
        and(eq(schema.sheets.id, sheetId), eq(schema.sheets.userId, userId)),
      );

    // Clean up retry count on success
    await db.update(schema.uploads).set({ retryCount: 0 }).where(uploadWhere);
  } catch (error) {
    await handleExtractionFailure(
      sheetId,
      error,
      uploads,
      userId,
      uploadId,
      runInBackground,
    );
  }
}

async function handleExtractionFailure(
  sheetId: string,
  error: unknown,
  uploads: R2Bucket,
  userId: string,
  uploadId?: string,
  runInBackground?: BackgroundRunner,
) {
  const db = getDb();
  const errorMessage = error instanceof Error ? error.message : "Unknown error";
  const uploadWhere = uploadId
    ? and(
        eq(schema.uploads.userId, userId),
        eq(schema.uploads.sheetId, sheetId),
        eq(schema.uploads.id, uploadId),
      )
    : and(
        eq(schema.uploads.userId, userId),
        eq(schema.uploads.sheetId, sheetId),
      );

  const uploadRecord = await db
    .select()
    .from(schema.uploads)
    .where(uploadWhere)
    .get();

  const currentRetryCount = uploadRecord?.retryCount ?? 0;

  if (currentRetryCount < MAX_RETRIES) {
    // Increment retry count and try again
    await db
      .update(schema.uploads)
      .set({ retryCount: currentRetryCount + 1 })
      .where(uploadWhere);

    // Wait a bit before retry (exponential backoff: 1s, 2s)
    await delayWithBackoff(currentRetryCount);

    // Retry
    await processSheetExtraction(
      sheetId,
      uploads,
      userId,
      uploadId,
      runInBackground,
    );
  } else {
    // Max retries reached, mark as failed
    await db
      .update(schema.sheets)
      .set({ state: SHEET_STATE.FAILED, errorMessage })
      .where(
        and(eq(schema.sheets.id, sheetId), eq(schema.sheets.userId, userId)),
      );

    await db.update(schema.uploads).set({ retryCount: 0 }).where(uploadWhere);
  }
}

export async function processProblemSolving(
  problemId: string,
  statement: string,
  userId: string,
) {
  const db = getDb();

  try {
    await db
      .update(schema.problems)
      .set({ state: PROBLEM_STATE.SOLVING })
      .where(
        and(
          eq(schema.problems.id, problemId),
          eq(schema.problems.userId, userId),
        ),
      );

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
        traceFeature: "problem_solving",
        traceUserId: userId,
        traceMeta: {
          problemId,
        },
      });

      solution = validated.solution;
      hintSteps = validated.hintSteps;
    }

    await db
      .update(schema.problems)
      .set({
        agentSolution: solution,
        hintSteps,
        state: PROBLEM_STATE.SOLVED,
      })
      .where(
        and(
          eq(schema.problems.id, problemId),
          eq(schema.problems.userId, userId),
        ),
      );
  } catch (error) {
    await handleSolvingFailure(problemId, error, userId);
  }
}

async function handleSolvingFailure(
  problemId: string,
  error: unknown,
  userId: string,
) {
  const db = getDb();
  const errorMessage = error instanceof Error ? error.message : "Unknown error";

  // Get current retry count from the problem's sheet
  const problem = await db
    .select({ sheetId: schema.problems.sheetId })
    .from(schema.problems)
    .where(
      and(
        eq(schema.problems.id, problemId),
        eq(schema.problems.userId, userId),
      ),
    )
    .get();

  if (!problem) return;

  const uploadRecord = await db
    .select()
    .from(schema.uploads)
    .where(
      and(
        eq(schema.uploads.sheetId, problem.sheetId),
        eq(schema.uploads.userId, userId),
      ),
    )
    .get();

  const currentRetryCount = uploadRecord?.retryCount ?? 0;

  if (currentRetryCount < MAX_RETRIES) {
    // Just retry immediately for solving, the extraction retry will handle backoff
    await delayWithBackoff(currentRetryCount);
    await db
      .update(schema.problems)
      .set({ state: PROBLEM_STATE.FAILED, errorMessage })
      .where(
        and(
          eq(schema.problems.id, problemId),
          eq(schema.problems.userId, userId),
        ),
      );
  } else {
    await db
      .update(schema.problems)
      .set({ state: PROBLEM_STATE.FAILED, errorMessage })
      .where(
        and(
          eq(schema.problems.id, problemId),
          eq(schema.problems.userId, userId),
        ),
      );
  }
}

async function delayWithBackoff(retryCount: number) {
  await new Promise((resolve) => setTimeout(resolve, 1000 * (retryCount + 1)));
}


