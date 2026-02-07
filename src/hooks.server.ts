import type { Handle } from "@sveltejs/kit";
import { dbService } from "$lib/db";

export const handle: Handle = async ({ event, resolve }) => {
  // Initialize database with D1 binding from Cloudflare
  const platform = event.platform as { env?: { DB?: D1Database } } | undefined;
  if (platform?.env?.DB) {
    dbService.init(platform.env.DB);
  }

  const response = await resolve(event);

  response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");

  return response;
};
