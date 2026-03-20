import * as v from "valibot";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "$lib/server/db";
import { PROBLEM_STATE, SHEET_STATE } from "$lib/domain";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";
import {
  base64ToBytes,
  bytesToBase64,
  extractBase64FromDataUrl,
} from "$lib/utils/base64";
import {
  buildSolvePrompt,
  buildSplitFromOcrPrompt,
} from "$lib/features/problems/server/prompts";
import { runMistralOcr } from "$lib/features/problems/server/ocr/mistral";
import { buildProblemFromSplitResult } from "$lib/features/problems/server/ocr/build-problem";
import { encodeSubproblemGuidanceMarker } from "$lib/features/problems/shared/subproblem-guidance";

const MAX_RETRIES = 2;
const MAX_HINT_STEPS = 3;
const D1_MAX_BIND_PARAMETERS = 100;
// Keep this in sync with generated SQL for `db.insert(schema.problems).values(...)`.
// D1 rejects statements over 100 bound parameters, and Drizzle currently binds
// defaulted columns like `lastInputMode`, so each row currently uses 16 binds.
const PROBLEM_INSERT_BIND_PARAMS_PER_ROW = 16;
const PROBLEM_INSERT_BATCH_SIZE = Math.max(
  1,
  Math.floor(D1_MAX_BIND_PARAMETERS / PROBLEM_INSERT_BIND_PARAMS_PER_ROW),
);

type BackgroundRunner = (task: Promise<void>) => Promise<void>;

type UploadRecord = typeof schema.uploads.$inferSelect;
type ProblemStatementStructure = NonNullable<
  typeof schema.problems.$inferInsert["statementStructure"]
>;

type GeneratedProblem = {
  id: string;
  statement: string;
  orderIndex: number;
  exerciseKey: string | null;
  statementStructure: ProblemStatementStructure | null;
};

function normalizeHintSteps(hints: string[]) {
  return hints
    .map((hint) => hint.trim())
    .filter((hint) => hint.length > 0)
    .slice(0, MAX_HINT_STEPS);
}

const splitFromOcrProblemSchema = v.object({
  exerciseKey: v.optional(v.string()),
  statement: v.string(),
  sharedIntro: v.optional(v.string()),
  sharedOutro: v.optional(v.string()),
  subparts: v.optional(
    v.array(
      v.object({
        label: v.string(),
        statement: v.string(),
      }),
    ),
  ),
});

const splitFromOcrSchema = v.array(splitFromOcrProblemSchema);

function buildUploadWhere(input: {
  userId: string;
  sheetId: string;
  uploadId?: string;
}) {
  if (input.uploadId) {
    return and(
      eq(schema.uploads.userId, input.userId),
      eq(schema.uploads.sheetId, input.sheetId),
      eq(schema.uploads.id, input.uploadId),
    );
  }

  return and(
    eq(schema.uploads.userId, input.userId),
    eq(schema.uploads.sheetId, input.sheetId),
  );
}

function buildProblemWhere(input: { userId: string; problemId: string }) {
  return and(
    eq(schema.problems.id, input.problemId),
    eq(schema.problems.userId, input.userId),
  );
}

function detectImageMimeType(bytes: Uint8Array) {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return "image/gif";
  }

  return "image/png";
}

function decodeOcrImageBase64(raw: string): Uint8Array {
  let normalized = raw.trim();

  if (normalized.startsWith("data:")) {
    normalized = extractBase64FromDataUrl(normalized);
  }

  normalized = normalized
    .replace(/\s+/g, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const remainder = normalized.length % 4;
  if (remainder !== 0) {
    normalized = normalized.padEnd(normalized.length + (4 - remainder), "=");
  }

  return base64ToBytes(normalized);
}

async function persistOcrImages(input: {
  upload: UploadRecord;
  sheetId: string;
  uploads: R2Bucket;
  pages: Array<{
    index: number;
    images: Array<{
      id: string;
      top_left_x: number | null;
      top_left_y: number | null;
      bottom_right_x: number | null;
      bottom_right_y: number | null;
      image_base64?: string | null;
      image_annotation?: string | null;
    }>;
  }>;
}) {
  const persisted: NonNullable<ProblemStatementStructure>["images"] = [];
  const warnings: string[] = [];
  let sequence = 0;

  for (const page of input.pages) {
    for (const [imageIndexOnPage, image] of page.images.entries()) {
      if (!image.image_base64) {
        continue;
      }

      let imageBytes: Uint8Array;
      try {
        imageBytes = decodeOcrImageBase64(image.image_base64);
      } catch {
        warnings.push(
          `Failed to decode OCR image on page ${page.index + 1} (image id: ${image.id}).`,
        );
        continue;
      }
      const mimeType = detectImageMimeType(imageBytes);
      const imageId = `img-${sequence + 1}`;
      const r2Key = `sheet-${input.sheetId}/upload-${input.upload.id}/ocr-${imageId}`;

      await input.uploads.put(r2Key, imageBytes, {
        httpMetadata: { contentType: mimeType },
      });

      persisted.push({
        id: imageId,
        ocrId: image.id,
        pageIndex: page.index,
        indexOnPage: imageIndexOnPage,
        r2Key,
        mimeType,
        annotation: image.image_annotation ?? null,
        topLeftX: image.top_left_x ?? null,
        topLeftY: image.top_left_y ?? null,
        bottomRightX: image.bottom_right_x ?? null,
        bottomRightY: image.bottom_right_y ?? null,
      });
      sequence += 1;
    }
  }

  return { images: persisted, warnings };
}

function normalizeSplitStatement(value: string) {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .trim();
}

function buildCanonicalOcrText(
  pages: Array<{
    index: number;
    markdown: string;
  }>,
) {
  const sortedPages = [...pages].sort((a, b) => a.index - b.index);
  return sortedPages
    .map((page) => `[[PAGE ${page.index + 1}]]\n${page.markdown.trim()}`)
    .join("\n\n");
}

async function markProblemFailed(input: {
  userId: string;
  problemId: string;
  errorMessage: string;
}) {
  const db = getDb();
  await db
    .update(schema.problems)
    .set({
      state: PROBLEM_STATE.FAILED,
      errorMessage: input.errorMessage,
    })
    .where(
      buildProblemWhere({ userId: input.userId, problemId: input.problemId }),
    );
}

async function loadUploadsForExtraction(input: {
  userId: string;
  sheetId: string;
  uploadId?: string;
}) {
  const db = getDb();
  return db
    .select()
    .from(schema.uploads)
    .where(buildUploadWhere(input))
    .orderBy(asc(schema.uploads.createdAt));
}

async function setSheetState(input: {
  userId: string;
  sheetId: string;
  state: (typeof SHEET_STATE)[keyof typeof SHEET_STATE];
  errorMessage?: string | null;
}) {
  const db = getDb();
  await db
    .update(schema.sheets)
    .set({
      state: input.state,
      errorMessage: input.errorMessage ?? null,
    })
    .where(
      and(eq(schema.sheets.id, input.sheetId), eq(schema.sheets.userId, input.userId)),
    );
}

async function setUploadRetryCount(input: {
  userId: string;
  sheetId: string;
  uploadId: string;
  retryCount: number;
}) {
  const db = getDb();
  await db
    .update(schema.uploads)
    .set({ retryCount: input.retryCount })
    .where(
      buildUploadWhere({
        userId: input.userId,
        sheetId: input.sheetId,
        uploadId: input.uploadId,
      }),
    );
}

async function generateProblemsForUpload(input: {
  upload: UploadRecord;
  uploads: R2Bucket;
  userId: string;
  sheetId: string;
}): Promise<GeneratedProblem[]> {
  const object = await input.uploads.get(input.upload.r2Key);
  if (!object) {
    throw new Error(`File data not found in R2 for key: ${input.upload.r2Key}`);
  }

  const base64Data = bytesToBase64(new Uint8Array(await object.arrayBuffer()));

  if (env.MOCK_AI === "true") {
    await new Promise((resolve) => setTimeout(resolve, 4000));
    return [
      {
        id: crypto.randomUUID(),
        exerciseKey: "Zad. 1",
        orderIndex: 0,
        statement: `Zad. 1\n\nMock OCR split problem A.\n\n[Source file](/raw/${input.upload.id})`,
        statementStructure: {
          ocrProvider: "mistral",
          ocrModel: "mock-ocr",
          rawText: "Mock OCR split problem A.",
          images: [],
          sourceUploadId: input.upload.id,
          sourceMimeType: input.upload.mimeType,
          warnings: [],
        },
      },
      {
        id: crypto.randomUUID(),
        exerciseKey: "Zad. 2",
        orderIndex: 1,
        statement: `Zad. 2\n\nMock OCR split problem B.\n\n[Source file](/raw/${input.upload.id})`,
        statementStructure: {
          ocrProvider: "mistral",
          ocrModel: "mock-ocr",
          rawText: "Mock OCR split problem B.",
          images: [],
          sourceUploadId: input.upload.id,
          sourceMimeType: input.upload.mimeType,
          warnings: [],
        },
      },
    ];
  }

  const ocr = await runMistralOcr({
    base64Data,
    mimeType: input.upload.mimeType,
    fileName: input.upload.fileName || "document",
  });

  const persistedOcr = await persistOcrImages({
    upload: input.upload,
    sheetId: input.sheetId,
    uploads: input.uploads,
    pages: ocr.pages,
  });

  const warnings: string[] = [...persistedOcr.warnings];
  if (ocr.pages.length === 0) {
    warnings.push("OCR returned zero pages.");
  }

  const canonicalOcrText = buildCanonicalOcrText(ocr.pages);
  const splitPrompt = buildSplitFromOcrPrompt(
    input.upload.fileName || "document",
    canonicalOcrText,
  );
  const splitOutput = await structuredLLMCall({
    prompt: splitPrompt,
    schema: splitFromOcrSchema,
    traceFeature: "sheet_split_from_ocr",
    traceUserId: input.userId,
    traceMeta: {
      sheetId: input.sheetId,
      uploadId: input.upload.id,
      fileName: input.upload.fileName,
      sourceMimeType: input.upload.mimeType,
      ocrModel: ocr.model ?? null,
      ocrPages: ocr.pages.length,
      extractedImages: persistedOcr.images.length,
    },
  });

  const normalizedSplitOutput = splitOutput
    .map((item) => ({
      exerciseKey: item.exerciseKey?.trim() || null,
      statement: normalizeSplitStatement(item.statement),
      sharedIntro: item.sharedIntro?.trim() || null,
      sharedOutro: item.sharedOutro?.trim() || null,
      subparts: (item.subparts ?? [])
        .map((subpart) => ({
          label: subpart.label.trim().toLowerCase(),
          statement: subpart.statement.trim(),
        }))
        .filter((subpart) => subpart.label.length > 0 && subpart.statement.length > 0),
    }))
    .filter((item) => item.statement.length > 0);

  if (normalizedSplitOutput.length === 0) {
    throw new Error("Gemini split returned no problems.");
  }

  return normalizedSplitOutput.map((item, orderIndex) => {
    const problemId = crypto.randomUUID();
    const built = buildProblemFromSplitResult({
      problemId,
      uploadId: input.upload.id,
      sourceMimeType: input.upload.mimeType,
      ocrModel: ocr.model ?? null,
      canonicalRawText: canonicalOcrText,
      splitStatement: item.statement,
      splitExerciseKey: item.exerciseKey,
      splitStructured: {
        sharedIntro: item.sharedIntro,
        sharedOutro: item.sharedOutro,
        subparts: item.subparts,
      },
      images: persistedOcr.images,
      warnings,
      orderIndex,
    });

    return {
      id: problemId,
      ...built,
    };
  });
}

async function insertExtractedProblems(input: {
  userId: string;
  sheetId: string;
  upload: UploadRecord;
  problems: GeneratedProblem[];
}) {
  if (input.problems.length === 0) {
    return [] as string[];
  }

  const db = getDb();
  const existingForUpload = await db
    .select({ id: schema.problems.id })
    .from(schema.problems)
    .where(
      and(
        eq(schema.problems.userId, input.userId),
        eq(schema.problems.sourceUploadId, input.upload.id),
      ),
    )
    .get();

  if (existingForUpload) {
    return [] as string[];
  }

  for (let i = 0; i < input.problems.length; i += PROBLEM_INSERT_BATCH_SIZE) {
    await db.insert(schema.problems).values(
      input.problems.slice(i, i + PROBLEM_INSERT_BATCH_SIZE).map((problem) => ({
        id: problem.id,
        userId: input.userId,
        sheetId: input.sheetId,
        sourceUploadId: input.upload.id,
        sourceFileName: input.upload.fileName,
        exerciseKey: problem.exerciseKey,
        orderIndex: problem.orderIndex,
        statement: problem.statement,
        statementStructure: problem.statementStructure,
        state: PROBLEM_STATE.PENDING,
        errorMessage: null,
        userSolution: null,
        agentSolution: null,
        hintSteps: null,
        createdAt: Date.now(),
      })),
    );
  }

  return input.problems.map((problem) => problem.id);
}

async function hasExtractedProblemsForUpload(input: {
  userId: string;
  uploadId: string;
}) {
  const db = getDb();
  const existing = await db
    .select({ id: schema.problems.id })
    .from(schema.problems)
    .where(
      and(
        eq(schema.problems.userId, input.userId),
        eq(schema.problems.sourceUploadId, input.uploadId),
      ),
    )
    .get();

  return Boolean(existing);
}

async function scheduleProblemSolvingTasks(input: {
  userId: string;
  problemIdsWithStatements: Array<{ id: string; statement: string }>;
  scheduleTask: BackgroundRunner;
}) {
  for (const problem of input.problemIdsWithStatements) {
    try {
      await input.scheduleTask(
        processProblemSolving(problem.id, problem.statement, input.userId),
      );
    } catch (taskError) {
      const message =
        taskError instanceof Error
          ? taskError.message
          : "Failed to schedule solving task";
      await markProblemFailed({
        userId: input.userId,
        problemId: problem.id,
        errorMessage: message,
      });
    }
  }
}

async function processSingleUploadExtraction(input: {
  userId: string;
  sheetId: string;
  upload: UploadRecord;
  uploads: R2Bucket;
  scheduleTask: BackgroundRunner;
  scheduleProblemSolving: boolean;
}) {
  let retryCount = input.upload.retryCount;

  while (true) {
    try {
      if (
        await hasExtractedProblemsForUpload({
          userId: input.userId,
          uploadId: input.upload.id,
        })
      ) {
        await setUploadRetryCount({
          userId: input.userId,
          sheetId: input.sheetId,
          uploadId: input.upload.id,
          retryCount: 0,
        });
        return;
      }

      const extracted = await generateProblemsForUpload({
        upload: input.upload,
        uploads: input.uploads,
        userId: input.userId,
        sheetId: input.sheetId,
      });

      const insertedProblemIds = await insertExtractedProblems({
        userId: input.userId,
        sheetId: input.sheetId,
        upload: input.upload,
        problems: extracted,
      });

      if (input.scheduleProblemSolving) {
        await scheduleProblemSolvingTasks({
          userId: input.userId,
          problemIdsWithStatements: extracted.filter((problem) =>
            insertedProblemIds.includes(problem.id),
          ),
          scheduleTask: input.scheduleTask,
        });
      }

      await setUploadRetryCount({
        userId: input.userId,
        sheetId: input.sheetId,
        uploadId: input.upload.id,
        retryCount: 0,
      });

      return;
    } catch (err) {
      if (retryCount < MAX_RETRIES) {
        retryCount += 1;
        await setUploadRetryCount({
          userId: input.userId,
          sheetId: input.sheetId,
          uploadId: input.upload.id,
          retryCount,
        });
        await delayWithBackoff(retryCount - 1);
        continue;
      }

      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      await setUploadRetryCount({
        userId: input.userId,
        sheetId: input.sheetId,
        uploadId: input.upload.id,
        retryCount: 0,
      });

      throw new Error(errorMessage);
    }
  }
}

export async function processSheetExtraction(
  sheetId: string,
  uploads: R2Bucket,
  userId: string,
  uploadId?: string,
  runInBackground?: BackgroundRunner,
  scheduleProblemSolving = true,
) {
  const scheduleTask: BackgroundRunner =
    runInBackground ??
    (async (task: Promise<void>) => {
      await task;
    });

  try {
    const uploadRecords = await loadUploadsForExtraction({
      userId,
      sheetId,
      uploadId,
    });

    if (uploadRecords.length === 0) {
      throw new Error(`Upload record not found for sheet: ${sheetId}`);
    }

    for (const uploadRecord of uploadRecords) {
      await processSingleUploadExtraction({
        userId,
        sheetId,
        upload: uploadRecord,
        uploads,
        scheduleTask,
        scheduleProblemSolving,
      });
    }

    await setSheetState({
      userId,
      sheetId,
      state: SHEET_STATE.READY,
      errorMessage: null,
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    await setSheetState({
      userId,
      sheetId,
      state: SHEET_STATE.FAILED,
      errorMessage,
    });
  }
}

async function processProblemSolving(
  problemId: string,
  statement: string,
  userId: string,
) {
  const db = getDb();

  try {
    const existing = await db
      .select({ state: schema.problems.state })
      .from(schema.problems)
      .where(buildProblemWhere({ userId, problemId }))
      .get();

    if (!existing || existing.state !== PROBLEM_STATE.PENDING) {
      return;
    }

    await db
      .update(schema.problems)
      .set({ state: PROBLEM_STATE.SOLVING, errorMessage: null })
      .where(
        and(
          buildProblemWhere({ userId, problemId }),
          eq(schema.problems.state, PROBLEM_STATE.PENDING),
        ),
      );

    let solution: string;
    let hintSteps: string[];

    if (env.MOCK_AI === "true") {
      solution = `Mock solution for: ${statement.slice(0, 50)}${statement.length > 50 ? "..." : ""}`;
      hintSteps = normalizeHintSteps([
        "First, consider the basic principles involved.",
        "Then, choose an approach that matches the structure of the problem.",
        "Finally, verify your result.",
      ]);
    } else {
      const validated = await structuredLLMCall({
        prompt: buildSolvePrompt(statement),
        schema: v.object({
          solution: v.string(),
          hintSteps: v.array(v.string()),
          subproblemGuidance: v.optional(
            v.array(
              v.object({
                label: v.string(),
                hintSteps: v.array(v.string()),
                solution: v.string(),
              }),
            ),
          ),
        }),
        traceFeature: "problem_solving",
        traceUserId: userId,
        traceMeta: {
          problemId,
        },
      });

      solution = validated.solution;
      const guidanceMarker = encodeSubproblemGuidanceMarker(
        (validated.subproblemGuidance ?? []).map((item) => ({
          label: item.label,
          hintSteps: normalizeHintSteps(item.hintSteps),
          solution: item.solution,
        })),
      );
      hintSteps = guidanceMarker
        ? [guidanceMarker, ...normalizeHintSteps(validated.hintSteps)]
        : normalizeHintSteps(validated.hintSteps);
    }

    await db
      .update(schema.problems)
      .set({
        agentSolution: solution,
        hintSteps,
        state: PROBLEM_STATE.SOLVED,
        errorMessage: null,
      })
      .where(
        and(
          buildProblemWhere({ userId, problemId }),
          eq(schema.problems.state, PROBLEM_STATE.SOLVING),
        ),
      );
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    await markProblemFailed({ userId, problemId, errorMessage });
  }
}

export async function processProblemSolvingForUser(input: {
  userId: string;
  problemId: string;
  statement: string;
}) {
  await processProblemSolving(input.problemId, input.statement, input.userId);
}

async function delayWithBackoff(retryCount: number) {
  await new Promise((resolve) => setTimeout(resolve, 1000 * (retryCount + 1)));
}
