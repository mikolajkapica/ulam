import { and, eq } from "drizzle-orm";
import { json, type RequestHandler } from "@sveltejs/kit";
import * as v from "valibot";
import { ensureRootCollectionForUser, getDb, schema } from "$lib/server/db";
import { E2E_FIXTURES, E2E_USER, isE2EAuthBypassRequest } from "$lib/server/e2e";

const bootstrapRequestSchema = v.object({});

const bootstrapResponseSchema = v.object({
  userId: v.string(),
  rootCollectionId: v.string(),
  collectionId: v.string(),
  collectionPath: v.string(),
  sheetId: v.string(),
  sheetSlug: v.string(),
  problemId: v.string(),
});

type BootstrapResponse = v.InferOutput<typeof bootstrapResponseSchema>;

export const POST: RequestHandler = async ({ request, platform }) => {
  if (!isE2EAuthBypassRequest(request.headers, platform?.env)) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }

  let input: unknown = {};
  const bodyText = await request.text();
  if (bodyText.length > 0) {
    try {
      input = JSON.parse(bodyText);
    } catch {
      return json({ error: "Invalid JSON body" }, { status: 400 });
    }
  }

  const parsedInput = v.safeParse(bootstrapRequestSchema, input);
  if (!parsedInput.success) {
    return json({ error: "Invalid bootstrap payload" }, { status: 400 });
  }

  const db = getDb();
  const createdAtDate = new Date(E2E_FIXTURES.createdAt);

  const existingUser = await db.query.users.findFirst({
    where: eq(schema.users.id, E2E_USER.id),
  });

  if (!existingUser) {
    await db.insert(schema.users).values({
      id: E2E_USER.id,
      name: E2E_USER.name,
      email: E2E_USER.email,
      emailVerified: true,
      image: E2E_USER.image,
      createdAt: createdAtDate,
      updatedAt: createdAtDate,
    });
  }

  const rootCollectionId = await ensureRootCollectionForUser(E2E_USER.id);

  let collection = await db.query.collections.findFirst({
    where: and(
      eq(schema.collections.id, E2E_FIXTURES.collection.id),
      eq(schema.collections.userId, E2E_USER.id),
    ),
  });

  if (!collection) {
    collection = await db.query.collections.findFirst({
      where: and(
        eq(schema.collections.userId, E2E_USER.id),
        eq(schema.collections.path, E2E_FIXTURES.collection.path),
      ),
    });
  }

  if (!collection) {
    await db.insert(schema.collections).values({
      id: E2E_FIXTURES.collection.id,
      userId: E2E_USER.id,
      name: E2E_FIXTURES.collection.name,
      path: E2E_FIXTURES.collection.path,
      colorHue: E2E_FIXTURES.collection.colorHue,
      createdAt: E2E_FIXTURES.createdAt,
    });

    collection = await db.query.collections.findFirst({
      where: and(
        eq(schema.collections.id, E2E_FIXTURES.collection.id),
        eq(schema.collections.userId, E2E_USER.id),
      ),
    });
  }

  if (!collection) {
    return json({ error: "Failed to create collection fixture" }, { status: 500 });
  }

  let sheet = await db.query.sheets.findFirst({
    where: and(
      eq(schema.sheets.id, E2E_FIXTURES.sheet.id),
      eq(schema.sheets.userId, E2E_USER.id),
    ),
  });

  if (!sheet) {
    sheet = await db.query.sheets.findFirst({
      where: and(
        eq(schema.sheets.userId, E2E_USER.id),
        eq(schema.sheets.collectionId, collection.id),
        eq(schema.sheets.slug, E2E_FIXTURES.sheet.slug),
      ),
    });
  }

  if (!sheet) {
    await db.insert(schema.sheets).values({
      id: E2E_FIXTURES.sheet.id,
      userId: E2E_USER.id,
      name: E2E_FIXTURES.sheet.name,
      slug: E2E_FIXTURES.sheet.slug,
      collectionId: collection.id,
      state: E2E_FIXTURES.sheet.state,
      errorMessage: null,
      createdAt: E2E_FIXTURES.createdAt,
    });

    sheet = await db.query.sheets.findFirst({
      where: and(
        eq(schema.sheets.id, E2E_FIXTURES.sheet.id),
        eq(schema.sheets.userId, E2E_USER.id),
      ),
    });
  }

  if (!sheet) {
    return json({ error: "Failed to create sheet fixture" }, { status: 500 });
  }

  let problem = await db.query.problems.findFirst({
    where: and(
      eq(schema.problems.id, E2E_FIXTURES.problem.id),
      eq(schema.problems.userId, E2E_USER.id),
    ),
  });

  if (!problem) {
    problem = await db.query.problems.findFirst({
      where: and(
        eq(schema.problems.userId, E2E_USER.id),
        eq(schema.problems.sheetId, sheet.id),
      ),
    });
  }

  if (!problem) {
    await db.insert(schema.problems).values({
      id: E2E_FIXTURES.problem.id,
      userId: E2E_USER.id,
      sheetId: sheet.id,
      sourceUploadId: null,
      sourceFileName: "e2e-fixture.txt",
      statement: E2E_FIXTURES.problem.statement,
      state: E2E_FIXTURES.problem.state,
      errorMessage: null,
      userSolution: null,
      userDrawing: null,
      lastInputMode: "text",
      drawingBoardHeight: null,
      agentSolution: "4",
      hintSteps: ["Add the two integers directly."],
      createdAt: E2E_FIXTURES.createdAt,
    });

    problem = await db.query.problems.findFirst({
      where: and(
        eq(schema.problems.id, E2E_FIXTURES.problem.id),
        eq(schema.problems.userId, E2E_USER.id),
      ),
    });
  }

  if (!problem) {
    return json({ error: "Failed to create problem fixture" }, { status: 500 });
  }

  const parsedResponse = v.safeParse(bootstrapResponseSchema, {
    userId: E2E_USER.id,
    rootCollectionId,
    collectionId: collection.id,
    collectionPath: collection.path,
    sheetId: sheet.id,
    sheetSlug: sheet.slug,
    problemId: problem.id,
  });

  if (!parsedResponse.success) {
    return json({ error: "Invalid bootstrap response" }, { status: 500 });
  }

  const response: BootstrapResponse = parsedResponse.output;
  return json(response);
};
