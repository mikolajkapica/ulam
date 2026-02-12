import { drizzle } from "drizzle-orm/d1";
import { eq } from "drizzle-orm";
import * as schema from "./schema";

export { schema };

let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;
let _initialized = false;

export async function initDb(d1Database: D1Database) {
  _db = drizzle(d1Database, { schema });

  if (!_initialized) {
    _initialized = true;
    await ensureRootCollection();
  }
}

export const ROOT_COLLECTION_ID = "root";
export const ROOT_COLLECTION_PATH = "";

async function ensureRootCollection() {
  const db = getDb();
  const root = await db.query.collections.findFirst({
    where: eq(schema.collections.id, "root"),
  });

  if (!root) {
    await db.insert(schema.collections).values({
      id: "root",
      name: "Root",
      path: "",
      colorHue: 0,
      createdAt: Date.now(),
    });
  }
}

export function getDb() {
  if (!_db) throw new Error("Database not initialized");
  return _db;
}
