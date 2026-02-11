import { getDb, schema, eq, asc } from "$lib/server/db";
import { error } from "@sveltejs/kit";

export async function load({ params }: { params: { sheetId: string } }) {
  const db = getDb();
  const [sheetResults, problems] = await Promise.all([
    db.select().from(schema.sheets).where(eq(schema.sheets.id, params.sheetId)),
    db
      .select()
      .from(schema.problems)
      .where(eq(schema.problems.sheetId, params.sheetId))
      .orderBy(asc(schema.problems.createdAt)),
  ]);

  const sheet = sheetResults[0] ?? null;
  if (!sheet) {
    throw error(404, "Sheet not found");
  }

  const collection = sheet.collectionId
    ? ((
        await db
          .select()
          .from(schema.collections)
          .where(eq(schema.collections.id, sheet.collectionId))
      )[0] ?? null)
    : null;

  return { sheet, problems, collectionName: collection?.name ?? null };
}
