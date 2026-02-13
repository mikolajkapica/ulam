import type { QueueJob, QueueJobInput } from "./types";

export async function enqueueJob(
  queue: Queue,
  job: QueueJobInput,
) {
  const messageId = crypto.randomUUID();
  const jobWithId = { ...job, messageId } as QueueJob;
  await queue.send(jobWithId);
  return messageId;
}
