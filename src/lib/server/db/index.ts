import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";
export { schema };

let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;
let _boundDatabase: D1Database | null = null;

export function initDb(d1Database: D1Database) {
  if (_db && _boundDatabase === d1Database) {
    return;
  }

  if (_db && _boundDatabase && _boundDatabase !== d1Database) {
    throw new Error("Database already initialized with a different binding");
  }

  _db = drizzle(d1Database, { schema });
  _boundDatabase = d1Database;
}

export function getDb() {
  if (!_db) throw new Error("Database not initialized");
  return _db;
}

export type AppDb = ReturnType<typeof getDb>;
export type AppDbTx = Parameters<Parameters<AppDb["transaction"]>[0]>[0];
export type AppDbExecutor = AppDb | AppDbTx;
