import { drizzle } from "drizzle-orm/d1";
import { eq, desc, asc, sql, isNull } from "drizzle-orm";
import * as schema from "./schema";
import type {
  Sheet,
  Problem,
  Collection,
  NewSheet,
  NewProblem,
  NewCollection,
} from "./schema";

export type { Collection, Sheet, Problem, NewCollection, NewSheet, NewProblem };

export type CollectionWithCounts = Collection & {
  sheetCount: number;
  problemCount: number;
};
export type SheetWithCount = Sheet & { problemCount: number };

export { schema, eq, desc, asc, sql, isNull };

let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function initDb(d1Database: D1Database) {
  _db = drizzle(d1Database, { schema });
}

export function getDb() {
  if (!_db) throw new Error("Database not initialized");
  return _db;
}
