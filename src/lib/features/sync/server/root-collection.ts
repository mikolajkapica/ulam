import { and, eq } from "drizzle-orm";
import { getDb, schema, type AppDbExecutor } from "$lib/server/db";

const ROOT_COLLECTION_PATH = "";

export async function ensureRootCollectionForUser(
  userId: string,
  db: AppDbExecutor = getDb(),
) {
  await db
    .insert(schema.collections)
    .values({
      id: crypto.randomUUID(),
      userId,
      name: "Root",
      path: ROOT_COLLECTION_PATH,
      colorHue: 0,
      createdAt: Date.now(),
    })
    .onConflictDoNothing({
      target: [schema.collections.userId, schema.collections.path],
    });

  const root = await db.query.collections.findFirst({
    where: and(
      eq(schema.collections.path, ROOT_COLLECTION_PATH),
      eq(schema.collections.userId, userId),
    ),
  });

  if (!root) {
    throw new Error("Failed to initialize root collection");
  }

  return root.id;
}
