import type { Handle } from "@sveltejs/kit";
import { building } from "$app/environment";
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
  event.locals.db = db;

  const { createAuth } = await import("$lib/auth");
  const auth = createAuth();
  const { svelteKitHandler } = await import("better-auth/svelte-kit");

  const session = await auth.api.getSession({
    headers: event.request.headers,
  });

  if (session) {
    event.locals.session = session.session;
    event.locals.user = session.user;
  }

  return svelteKitHandler({ event, resolve, auth, building });
};
