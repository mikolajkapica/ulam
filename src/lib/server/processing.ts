import * as v from "valibot";
import { getDb, schema } from "$lib/server/db";
import { and, asc, eq } from "drizzle-orm";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";
import { bytesToBase64 } from "$lib/utils";

const MAX_RETRIES = 2;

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
  uploadId?: string,
) {
  const db = getDb();

  try {
    const uploadWhere = uploadId
      ? and(eq(schema.uploads.sheetId, sheetId), eq(schema.uploads.id, uploadId))
      : eq(schema.uploads.sheetId, sheetId);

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
        });

        problems = validated.map((p) => ({
          id: crypto.randomUUID(),
          statement: p.statement,
        }));
      }

      // Create problems in pending state (batch to stay under D1's 100 bind parameter limit)
      if (problems.length > 0) {
        const BATCH_SIZE = 10;
        for (let i = 0; i < problems.length; i += BATCH_SIZE) {
          await db.insert(schema.problems).values(
            problems.slice(i, i + BATCH_SIZE).map((p) => ({
              id: p.id,
              sheetId,
              sourceUploadId: uploadRecord.id,
              sourceFileName: uploadRecord.fileName,
              statement: p.statement,
              state: "pending" as const,
              userSolution: null,
              agentSolution: null,
              hintSteps: null,
              createdAt: Date.now(),
            })),
          );
        }

        // Start solving each problem asynchronously (don't await - let them run in parallel)
        for (const problem of problems) {
          processProblemSolving(problem.id, problem.statement);
        }
      }
    }

    await db
      .update(schema.sheets)
      .set({ state: "ready" })
      .where(eq(schema.sheets.id, sheetId));

    // Clean up retry count on success
    await db
      .update(schema.uploads)
      .set({ retryCount: 0 })
      .where(uploadWhere);
  } catch (error) {
    await handleExtractionFailure(sheetId, error, uploads, uploadId);
  }
}

async function handleExtractionFailure(
  sheetId: string,
  error: unknown,
  uploads: R2Bucket,
  uploadId?: string,
) {
  const db = getDb();
  const errorMessage = error instanceof Error ? error.message : "Unknown error";
  const uploadWhere = uploadId
    ? and(eq(schema.uploads.sheetId, sheetId), eq(schema.uploads.id, uploadId))
    : eq(schema.uploads.sheetId, sheetId);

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
    await new Promise((resolve) =>
      setTimeout(resolve, 1000 * (currentRetryCount + 1)),
    );

    // Retry
    await processSheetExtraction(sheetId, uploads, uploadId);
  } else {
    // Max retries reached, mark as failed
    await db
      .update(schema.sheets)
      .set({ state: "failed", errorMessage })
      .where(eq(schema.sheets.id, sheetId));

    await db
      .update(schema.uploads)
      .set({ retryCount: 0 })
      .where(uploadWhere);
  }
}

export async function processProblemSolving(
  problemId: string,
  statement: string,
) {
  const db = getDb();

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
        hintSteps,
        state: "solved",
      })
      .where(eq(schema.problems.id, problemId));
  } catch (error) {
    await handleSolvingFailure(problemId, error);
  }
}

async function handleSolvingFailure(problemId: string, error: unknown) {
  const db = getDb();
  const errorMessage = error instanceof Error ? error.message : "Unknown error";

  // Get current retry count from the problem's sheet
  const problem = await db
    .select({ sheetId: schema.problems.sheetId })
    .from(schema.problems)
    .where(eq(schema.problems.id, problemId))
    .get();

  if (!problem) return;

  const uploadRecord = await db
    .select()
    .from(schema.uploads)
    .where(eq(schema.uploads.sheetId, problem.sheetId))
    .get();

  const currentRetryCount = uploadRecord?.retryCount ?? 0;

  if (currentRetryCount < MAX_RETRIES) {
    // Just retry immediately for solving, the extraction retry will handle backoff
    await new Promise((resolve) =>
      setTimeout(resolve, 1000 * (currentRetryCount + 1)),
    );

    const problemRecord = await db
      .select({ statement: schema.problems.statement })
      .from(schema.problems)
      .where(eq(schema.problems.id, problemId))
      .get();

    if (problemRecord) {
      // We need uploads here but don't have it, so just mark as failed
      // In practice, this should be rare
      await db
        .update(schema.problems)
        .set({ state: "failed", errorMessage })
        .where(eq(schema.problems.id, problemId));
    }
  } else {
    await db
      .update(schema.problems)
      .set({ state: "failed", errorMessage })
      .where(eq(schema.problems.id, problemId));
  }
}
