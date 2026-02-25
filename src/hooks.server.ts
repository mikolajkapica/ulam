import type { Handle } from "@sveltejs/kit";
import { building } from "$app/environment";
import { getDb, initDb } from "$lib/server/db";
import { createAuth } from "$lib/auth";
import { svelteKitHandler } from "better-auth/svelte-kit";

export const handle: Handle = async ({ event, resolve }) => {
  const db = event.platform?.env?.DB;
  if (!db) {
    throw new Error(
      "D1 database not found. Make sure to run with: wrangler pages dev --local",
    );
  }
  await initDb(db);

  const auth = createAuth(getDb());

  const session = await auth.api.getSession({
    headers: event.request.headers,
  });

  if (session) {
    event.locals.session = session.session;
    event.locals.user = session.user;
  }

  return svelteKitHandler({ event, resolve, auth, building });
};
