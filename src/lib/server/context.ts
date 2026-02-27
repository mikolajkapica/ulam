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

export function getUser() {
  const event = getRequestEvent();
  const user = event.locals.user;

  if (!user || typeof user.id !== "string" || typeof user.email !== "string") {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    name: typeof user.name === "string" ? user.name : null,
    origin: event.url.origin,
  };
}

export function getAuthenticatedUserOrThrow() {
  const user = getUser();
  if (!user) {
    throw error(401, "Authentication required");
  }

  return user;
}
