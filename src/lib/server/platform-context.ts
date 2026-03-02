import { getServerContext } from "$lib/server/context-internal";

export function getUploadsBucketOrThrow() {
  const { platform } = getServerContext();
  const uploads = platform.env?.UPLOADS;

  if (!uploads) {
    throw new Error("R2 bucket not available");
  }

  return uploads;
}

export function createBackgroundRunner() {
  const { platform } = getServerContext();

  return async (task: Promise<void>) => {
    if (platform.context?.waitUntil) {
      platform.context.waitUntil(task);
      return;
    }

    await task;
  };
}
