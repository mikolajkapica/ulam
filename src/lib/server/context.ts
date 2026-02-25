import { getRequestEvent } from "$app/server";
import { error } from "@sveltejs/kit";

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

export function getAuthenticatedUserIdOrThrow() {
  const event = getRequestEvent();
  const userId = event.locals.user?.id;

  if (typeof userId !== "string" || userId.length === 0) {
    throw error(401, "Authentication required");
  }

  return userId;
}
