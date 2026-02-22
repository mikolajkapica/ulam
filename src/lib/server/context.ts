import { getRequestEvent } from "$app/server";

export function getUploadsBucketOrThrow() {
  const event = getRequestEvent();
  const uploads = (event.platform?.env as { UPLOADS?: R2Bucket } | undefined)
    ?.UPLOADS;

  if (!uploads) {
    throw new Error("R2 bucket not available");
  }

  return uploads;
}

export function createBackgroundRunner() {
  const event = getRequestEvent();
  const context = event.platform?.context as
    | { waitUntil?: (promise: Promise<unknown>) => void }
    | undefined;

  return async (task: Promise<void>) => {
    if (context?.waitUntil) {
      context.waitUntil(task);
      return;
    }

    await task;
  };
}
