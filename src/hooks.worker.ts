import { initDb, getDb, schema } from "$lib/server/db";
import { eq } from "drizzle-orm";
import type { QueueJob } from "$lib/server/queue/types";
import { MAX_RETRY_COUNT } from "$lib/server/queue/types";
import {
  processExtractJob,
  processSolveJob,
} from "$lib/server/queue/processors";

interface QueueMessage {
  body: unknown;
  ack(): void;
  retry(): void;
}

interface QueueBatch {
  messages: QueueMessage[];
}

interface Env {
  DB?: D1Database;
  AI_QUEUE?: Queue;
  UPLOADS?: R2Bucket;
}

async function markJobFailed(job: QueueJob, error: unknown) {
  const db = getDb();
  const errorMessage = error instanceof Error ? error.message : "Unknown error";

  switch (job.type) {
    case "extract":
      await db
        .update(schema.sheets)
        .set({ state: "failed", errorMessage })
        .where(eq(schema.sheets.id, job.sheetId));
      break;
    case "solve":
      await db
        .update(schema.problems)
        .set({ state: "failed", errorMessage })
        .where(eq(schema.problems.id, job.problemId));
      break;
  }
}

async function requeueWithRetry(
  queue: Queue,
  job: QueueJob,
  currentRetryCount: number,
) {
  const jobWithRetry = {
    ...job,
    retryCount: currentRetryCount + 1,
  };
  await queue.send(jobWithRetry);
}

export async function queue(batch: QueueBatch, env: Env) {
  // Initialize DB for this batch
  const db = env.DB;
  if (db) {
    initDb(db);
  }

  const queue = env.AI_QUEUE;

  for (const message of batch.messages) {
    const job = message.body as QueueJob;
    const currentRetryCount = job.retryCount ?? 0;

    try {
      switch (job.type) {
        case "extract":
          if (!queue) throw new Error("Queue not available");
          if (!env.UPLOADS) throw new Error("R2 bucket not available");
          await processExtractJob(job, queue, env.UPLOADS);
          break;
        case "solve":
          await processSolveJob(job);
          break;
      }
      message.ack();
    } catch (error) {
      if (currentRetryCount >= MAX_RETRY_COUNT) {
        // Max retries reached, mark as failed
        await markJobFailed(job, error);
        message.ack();
      } else if (queue) {
        // Re-enqueue with incremented retry count
        await requeueWithRetry(queue, job, currentRetryCount);
        message.ack();
      } else {
        // No queue available, can't retry
        await markJobFailed(job, error);
        message.ack();
      }
    }
  }
}
