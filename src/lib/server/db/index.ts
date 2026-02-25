import { drizzle } from "drizzle-orm/d1";
import { and, eq } from "drizzle-orm";
import * as schema from "./schema";
import { ROOT_COLLECTION_PATH } from "../../utils/constants";
export { schema };

let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export async function initDb(d1Database: D1Database) {
  _db = drizzle(d1Database, { schema });
}

export function getDb() {
  if (!_db) throw new Error("Database not initialized");
  return _db;
}

export async function ensureRootCollectionForUser(userId: string) {
  const db = getDb();
  const root = await db.query.collections.findFirst({
    where: and(
      eq(schema.collections.path, ROOT_COLLECTION_PATH),
      eq(schema.collections.userId, userId),
    ),
  });

  if (!root) {
    const id = crypto.randomUUID();
    await db.insert(schema.collections).values({
      id,
      userId,
      name: "Root",
      path: ROOT_COLLECTION_PATH,
      colorHue: 0,
      createdAt: Date.now(),
    });

    return id;
  }

  return root.id;
}
