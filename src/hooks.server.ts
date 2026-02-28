import type { Handle } from "@sveltejs/kit";
import { building } from "$app/environment";
import { initDb } from "$lib/server/db";
import { createAuthInitializer as createAuth } from "$lib/features/auth/server/initializer";
import { svelteKitHandler } from "better-auth/svelte-kit";

export const handle: Handle = async ({ event, resolve }) => {
  const db = event.platform?.env?.DB;
  if (!db) {
    throw new Error("Database not found in environment variables");
  }

  await initDb(db);

  const auth = createAuth();

  const session = await auth.api.getSession({
    headers: event.request.headers,
  });

  if (session) {
    event.locals.session = session.session;
    event.locals.user = session.user;
  }

  return svelteKitHandler({ event, resolve, auth, building });
};
