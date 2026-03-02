import { getRequestEvent } from "$app/server";

type PlatformBindings = {
  env?: {
    UPLOADS?: R2Bucket;
  };
  context?: {
    waitUntil?: (promise: Promise<unknown>) => void;
  };
};

export function getServerContext() {
  const event = getRequestEvent();
  const platform = (event.platform as PlatformBindings | undefined) ?? {};

  return {
    event,
    platform,
  };
}
