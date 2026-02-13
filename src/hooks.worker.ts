import { initDb } from "$lib/server/db";
import type { QueueJob } from "$lib/server/queue/types";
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

    try {
      switch (job.type) {
        case "extract":
          if (!queue) throw new Error("Queue not available");
          await processExtractJob(job, queue);
          break;
        case "solve":
          await processSolveJob(job);
          break;
      }
      message.ack();
    } catch (error) {
      // Let Cloudflare handle retries
      message.retry();
    }
  }
}
