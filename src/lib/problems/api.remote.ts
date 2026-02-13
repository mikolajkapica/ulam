import * as v from "valibot";
import { query, command } from "$app/server";
import { getDb, schema } from "$lib/server/db";
import { and, eq, asc } from "drizzle-orm";
import { structuredLLMCall } from "$lib/server/llm";
import { env } from "$env/dynamic/private";
import type { Problem } from "@/server/db/schema";

export const createProblems = command(
  v.array(
    v.object({
      id: v.string(),
      sheetId: v.string(),
      statement: v.string(),
      answer: v.optional(v.nullable(v.string())),
    }),
  ),
  async (problems) => {
    const db = getDb();
    await db.insert(schema.problems).values(
      problems.map((p) => ({
        id: p.id,
        sheetId: p.sheetId,
        statement: p.statement,
        state: "processing" as const,
        userSolution: null,
        agentSolution: null,
        hintSteps: null,
        createdAt: Date.now(),
      })),
    );
  },
);

export const getProblemsForSheet = query(v.string(), async (sheetId) => {
  const db = getDb();
  return await db
    .select()
    .from(schema.problems)
    .where(eq(schema.problems.sheetId, sheetId))
    .orderBy(asc(schema.problems.createdAt));
});

export const getProblemByPath = query(
  v.object({
    collectionPath: v.string(),
    sheetSlug: v.string(),
    problemId: v.string(),
  }),
  async ({ collectionPath, sheetSlug, problemId }): Promise<Problem> => {
    const db = getDb();
    const problem = await db
      .select({
        id: schema.problems.id,
        sheetId: schema.problems.sheetId,
        statement: schema.problems.statement,
        state: schema.problems.state,
        userSolution: schema.problems.userSolution,
        agentSolution: schema.problems.agentSolution,
        hintSteps: schema.problems.hintSteps,
        createdAt: schema.problems.createdAt,
      })
      .from(schema.problems)
      .leftJoin(schema.sheets, eq(schema.problems.sheetId, schema.sheets.id))
      .leftJoin(
        schema.collections,
        eq(schema.sheets.collectionId, schema.collections.id),
      )
      .where(
        and(
          eq(schema.problems.id, problemId),
          eq(schema.sheets.slug, sheetSlug),
          eq(schema.collections.path, (collectionPath)),
        ),
      )
      .get();

    if (!problem) {
      throw new Error("Problem not found");
    }

    return problem;
  },
);

export const updateProblemUserSolution = command(
  v.object({
    id: v.string(),
    userSolution: v.string(),
  }),
  async ({ id, userSolution }) => {
    const db = getDb();
    await db
      .update(schema.problems)
      .set({ userSolution })
      .where(eq(schema.problems.id, id));
  },
);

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

const CHECK_ANSWER_PROMPT = (
  statement: string,
  agentSolution: string,
  userSolution: string,
) => `Compare student solution to model answer.Problem: ${statement}
Model: ${agentSolution}
Student: ${userSolution}`;

export const checkAnswer = command(
  v.object({
    statement: v.string(),
    agentSolution: v.string(),
    userSolution: v.string(),
  }),
  async ({ statement, agentSolution, userSolution }) => {
    if (env.MOCK_AI === "true") {
      return {
        verdict: "correct" as const,
        details:
          "Mock feedback: Your solution matches the expected logic perfectly.",
        confidence: "high" as const,
        isCorrect: true,
      };
    }

    const validated = await structuredLLMCall({
      prompt: CHECK_ANSWER_PROMPT(statement, agentSolution, userSolution),
      temperature: 0.1,
      schema: v.object({
        verdict: v.picklist(["correct", "incorrect", "partially_correct"]),
        details: v.string(),
        confidence: v.picklist(["high", "medium", "low"]),
        isCorrect: v.boolean(),
      }),
    });

    return validated;
  },
);
