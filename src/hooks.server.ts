import type { Handle } from "@sveltejs/kit";
import { initDb } from "$lib/server/db";

export const handle: Handle = async ({ event, resolve }) => {
  const db = (event.platform?.env as { DB?: D1Database } | undefined)?.DB;
  if (!db) {
    throw new Error(
      "D1 database not found. Make sure to run with: wrangler pages dev --local",
    );
  }

  await initDb(db);

  return resolve(event);
};
