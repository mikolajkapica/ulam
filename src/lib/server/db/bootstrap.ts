import { and, eq } from "drizzle-orm";
import * as schema from "./schema";
import { ROOT_COLLECTION_PATH } from "../../utils/constants";
import { getDb } from ".";
export { schema };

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
