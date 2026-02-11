import * as v from "valibot";
import { query, command } from "$app/server";
import { getDb, schema, eq, isNull, desc, sql } from "$lib/server/db";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";

// Sheets
export const getStandaloneSheets = query(async () => {
  const db = getDb();
  return await db
    .select({
      id: schema.sheets.id,
      name: schema.sheets.name,
      collectionId: schema.sheets.collectionId,
      createdAt: schema.sheets.createdAt,
      problemCount: sql<number>`count(${schema.problems.id})`,
    })
    .from(schema.sheets)
    .leftJoin(schema.problems, eq(schema.sheets.id, schema.problems.sheetId))
    .where(isNull(schema.sheets.collectionId))
    .groupBy(schema.sheets.id)
    .orderBy(desc(schema.sheets.createdAt));
});

export const getSheetsInCollection = query(
  v.optional(v.nullable(v.string())),
  async (collectionId) => {
    if (!collectionId) return [];
    const db = getDb();
    return await db
      .select({
        id: schema.sheets.id,
        name: schema.sheets.name,
        collectionId: schema.sheets.collectionId,
        createdAt: schema.sheets.createdAt,
        problemCount: sql<number>`count(${schema.problems.id})`,
      })
      .from(schema.sheets)
      .leftJoin(schema.problems, eq(schema.sheets.id, schema.problems.sheetId))
      .where(eq(schema.sheets.collectionId, collectionId))
      .groupBy(schema.sheets.id)
      .orderBy(desc(schema.sheets.createdAt));
  },
);

export const createSheet = command(
  v.object({
    id: v.string(),
    name: v.string(),
    collectionId: v.optional(v.nullable(v.string())),
    createdAt: v.number(),
  }),
  async (input) => {
    const db = getDb();
    await db.insert(schema.sheets).values(input);
    if (input.collectionId) {
      getSheetsInCollection(input.collectionId).refresh();
    } else {
      getStandaloneSheets().refresh();
    }
  },
);

export const updateSheet = command(
  v.object({
    id: v.string(),
    name: v.optional(v.string()),
    collectionId: v.optional(v.nullable(v.string())),
    prevCollectionId: v.optional(v.nullable(v.string())),
  }),
  async ({ id, name, collectionId, prevCollectionId }) => {
    const db = getDb();
    const updates: Record<string, string | null> = {};
    if (name !== undefined) updates.name = name;
    if (collectionId !== undefined) updates.collectionId = collectionId;

    if (Object.keys(updates).length > 0) {
      await db
        .update(schema.sheets)
        .set(updates)
        .where(eq(schema.sheets.id, id));
    }

    getStandaloneSheets().refresh();
    if (prevCollectionId) getSheetsInCollection(prevCollectionId).refresh();
    if (collectionId) getSheetsInCollection(collectionId).refresh();
  },
);

export const deleteSheet = command(
  v.object({
    id: v.string(),
    collectionId: v.optional(v.nullable(v.string())),
  }),
  async ({ id, collectionId }) => {
    const db = getDb();
    // Delete all problems first
    await db.delete(schema.problems).where(eq(schema.problems.sheetId, id));
    // Then delete the sheet
    await db.delete(schema.sheets).where(eq(schema.sheets.id, id));

    getStandaloneSheets().refresh();
    if (collectionId) getSheetsInCollection(collectionId).refresh();
  },
);

export const getSheetById = query(v.string(), async (id) => {
  const db = getDb();
  const results = await db
    .select()
    .from(schema.sheets)
    .where(eq(schema.sheets.id, id));
  return results[0] ?? null;
});

// Extract
const EXTRACT_PROMPT = (name: string) =>
  `Extract all exercises from "${name}".`;

export const extractProblems = command(
  v.object({
    fileData: v.string(),
    mimeType: v.string(),
    fileName: v.optional(v.string()),
  }),
  async ({ fileData, mimeType, fileName }) => {
    if (env.MOCK_AI === "true") {
      return {
        problems: [
          {
            id: `mock-${crypto.randomUUID()}`,
            statement: "What is $2+2$?",
          },
          {
            id: `mock-${crypto.randomUUID()}`,
            statement: "Solve for $x$: $x^2 - 4 = 0$",
          },
        ],
      };
    }

    const base64Data = fileData.includes(",")
      ? fileData.split(",")[1]
      : fileData;

    const validated = await structuredLLMCall({
      prompt: EXTRACT_PROMPT(fileName || "document"),
      imageData: base64Data,
      mimeType,
      schema: v.object({
        problems: v.array(
          v.object({
            id: v.string(),
            statement: v.string(),
          }),
        ),
      }),
    });

    return validated;
  },
);

// Solve
const SOLVE_PROMPT = (statement: string) => `
Provide a detailed solution and progressive hints for this problem.
Problem: ${statement}`;

export const solveProblem = command(
  v.object({
    problemId: v.string(),
    statement: v.string(),
  }),
  async ({ problemId, statement }) => {
    const db = getDb();
    if (env.MOCK_AI === "true") {
      const mockSolution = `Mock solution for: ${statement.slice(0, 50)}${statement.length > 50 ? "..." : ""}`;
      const mockHintSteps = [
        "First, consider the basic principles involved.",
        "Then, apply the relevant formulas.",
        "Finally, verify your result.",
      ];
      await db
        .update(schema.problems)
        .set({
          agentSolution: mockSolution,
          hintSteps: JSON.stringify(mockHintSteps),
          state: "solved",
        })
        .where(eq(schema.problems.id, problemId));
      return { solution: mockSolution, hintSteps: mockHintSteps };
    }

    const validated = await structuredLLMCall({
      prompt: SOLVE_PROMPT(statement),
      schema: v.object({
        solution: v.string(),
        hintSteps: v.array(v.string()),
      }),
    });

    await db
      .update(schema.problems)
      .set({
        agentSolution: validated.solution,
        hintSteps: JSON.stringify(validated.hintSteps),
        state: "solved",
      })
      .where(eq(schema.problems.id, problemId));

    return validated;
  },
);
