import { drizzle } from "drizzle-orm/d1";
import { eq, desc, asc, sql } from "drizzle-orm";
import * as schema from "./schema";
import type { Sheet, Problem, NewSheet, NewProblem } from "./schema";

export type { Sheet, Problem };

export type SheetWithCount = Sheet & { problemCount: number };

class DatabaseService {
  private db: ReturnType<typeof drizzle<typeof schema>> | null = null;

  init(d1Database: D1Database) {
    this.db = drizzle(d1Database, { schema });
  }

  private getDb() {
    if (!this.db) throw new Error("Database not initialized");
    return this.db;
  }

  async insertSheet(sheet: NewSheet) {
    await this.getDb().insert(schema.sheets).values(sheet);
  }

  async getSheets(): Promise<Sheet[]> {
    return this.getDb()
      .select()
      .from(schema.sheets)
      .orderBy(desc(schema.sheets.createdAt));
  }

  async getSheetsWithCounts(): Promise<SheetWithCount[]> {
    const result = await this.getDb()
      .select({
        id: schema.sheets.id,
        name: schema.sheets.name,
        createdAt: schema.sheets.createdAt,
        problemCount: sql<number>`count(${schema.problems.id})`,
      })
      .from(schema.sheets)
      .leftJoin(schema.problems, eq(schema.sheets.id, schema.problems.sheetId))
      .groupBy(schema.sheets.id)
      .orderBy(desc(schema.sheets.createdAt));

    return result;
  }

  async getSheetById(sheetId: string): Promise<Sheet | null> {
    const results = await this.getDb()
      .select()
      .from(schema.sheets)
      .where(eq(schema.sheets.id, sheetId));
    return results[0] ?? null;
  }

  async insertProblems(problems: NewProblem[]) {
    if (problems.length === 0) return;
    await this.getDb().insert(schema.problems).values(problems);
  }

  async updateProblemAgentSolutionAndHints(
    id: string,
    agentSolution: string,
    hintSteps: string,
  ) {
    await this.getDb()
      .update(schema.problems)
      .set({ agentSolution, hintSteps, state: "solved" })
      .where(eq(schema.problems.id, id));
  }

  async updateProblemUserSolution(id: string, userSolution: string) {
    await this.getDb()
      .update(schema.problems)
      .set({ userSolution })
      .where(eq(schema.problems.id, id));
  }

  async getProblemsBySheetId(sheetId: string): Promise<Problem[]> {
    return this.getDb()
      .select()
      .from(schema.problems)
      .where(eq(schema.problems.sheetId, sheetId))
      .orderBy(asc(schema.problems.createdAt));
  }

  async updateSheetName(sheetId: string, newName: string) {
    await this.getDb()
      .update(schema.sheets)
      .set({ name: newName })
      .where(eq(schema.sheets.id, sheetId));
  }

  async deleteSheet(sheetId: string) {
    // Delete all problems first
    await this.getDb()
      .delete(schema.problems)
      .where(eq(schema.problems.sheetId, sheetId));
    // Then delete the sheet
    await this.getDb()
      .delete(schema.sheets)
      .where(eq(schema.sheets.id, sheetId));
  }
}

export const dbService = new DatabaseService();
