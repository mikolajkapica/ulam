import type { Handle } from "@sveltejs/kit";
import { initDb } from "$lib/server/db";

export const handle: Handle = async ({ event, resolve }) => {
  // bits-ui uses a global ID counter for generated element IDs.
  // Reset it per request so SSR IDs match client-side hydration IDs.
  const globalWithBitsCounter = globalThis as typeof globalThis & {
    bitsIdCounter?: { current: number };
  };
  if (globalWithBitsCounter.bitsIdCounter) {
    globalWithBitsCounter.bitsIdCounter.current = 0;
  }

  const db = (event.platform?.env as { DB?: D1Database } | undefined)?.DB;
  if (!db) {
    throw new Error(
      "D1 database not found. Make sure to run with: wrangler pages dev --local",
    );
  }

  await initDb(db);

  return resolve(event);
};
