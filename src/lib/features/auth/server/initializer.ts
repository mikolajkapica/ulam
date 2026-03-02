import type { RequestEvent } from "@sveltejs/kit";
import { createAuth } from "$lib/features/auth/server/create-auth";

export { createAuth };

export function createAuthInitializer(event: RequestEvent) {
  return createAuth(event);
}
