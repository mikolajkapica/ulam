import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";
export { schema };

let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export async function initDb(d1Database: D1Database) {
  _db = drizzle(d1Database, { schema });
}

export function getDb() {
  if (!_db) throw new Error("Database not initialized");
  return _db;
}
