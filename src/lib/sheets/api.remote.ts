import * as v from "valibot";
import { query, command } from "$app/server";
import { dbService } from "$lib/server/db";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";

// Sheets
export const getStandaloneSheets = query(async () => {
  return dbService.getStandaloneSheetsWithCounts();
});

export const getSheetsInCollection = query(
  v.optional(v.nullable(v.string())),
  async (collectionId) => {
    if (!collectionId) return [];
    return dbService.getSheetsInCollectionWithCounts(collectionId);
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
    await dbService.insertSheet(input);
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
    if (name !== undefined) await dbService.updateSheetName(id, name);
    if (collectionId !== undefined)
      await dbService.updateSheetCollection(id, collectionId);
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
    await dbService.deleteSheet(id);
    getStandaloneSheets().refresh();
    if (collectionId) getSheetsInCollection(collectionId).refresh();
  },
);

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
    if (env.MOCK_AI === "true") {
      const mockSolution = `Mock solution for: ${statement.slice(0, 50)}${statement.length > 50 ? "..." : ""}`;
      const mockHintSteps = [
        "First, consider the basic principles involved.",
        "Then, apply the relevant formulas.",
        "Finally, verify your result.",
      ];
      await dbService.updateProblemAgentSolutionAndHints(
        problemId,
        mockSolution,
        JSON.stringify(mockHintSteps),
      );
      return { solution: mockSolution, hintSteps: mockHintSteps };
    }

    const validated = await structuredLLMCall({
      prompt: SOLVE_PROMPT(statement),
      schema: v.object({
        solution: v.string(),
        hintSteps: v.array(v.string()),
      }),
    });

    await dbService.updateProblemAgentSolutionAndHints(
      problemId,
      validated.solution,
      JSON.stringify(validated.hintSteps),
    );

    return validated;
  },
);
