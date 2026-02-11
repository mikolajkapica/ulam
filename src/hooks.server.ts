import type { Handle } from "@sveltejs/kit";
import { dbService } from "$lib/server/db";
import { dev } from "$app/environment";

// For development: create a mock D1 database that returns empty results
function initializeMockDatabase() {
  const mockD1Database: D1Database = {
    prepare: (_sql: string) => {
      return {
        bind: (..._params: unknown[]) => ({
          first: async () => null,
          all: async () => [],
          run: async () => ({ success: true }),
        }),
        first: async () => null,
        all: async () => [],
        run: async () => ({ success: true }),
      } as unknown as D1PreparedStatement;
    },
  } as D1Database;

  dbService.init(mockD1Database);
}

export const handle: Handle = async ({ event, resolve }) => {
  // Initialize database with D1 binding from Cloudflare
  const platform = event.platform as { env?: { DB?: D1Database } } | undefined;
  if (platform?.env?.DB) {
    dbService.init(platform.env.DB);
  } else if (dev) {
    // In development without Cloudflare bindings, use a mock database
    console.warn(
      "No D1 database binding found. Using mock database for development.",
    );
    console.warn(
      "To use the real local database, run: npm exec wrangler pages dev --local .svelte-kit/cloudflare",
    );
    initializeMockDatabase();
  }

  const response = await resolve(event);

  response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");

  return response;
};
