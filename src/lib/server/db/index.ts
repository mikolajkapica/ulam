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

class DatabaseService {
  private db: ReturnType<typeof drizzle<typeof schema>> | null = null;

  init(d1Database: D1Database) {
    this.db = drizzle(d1Database, { schema });
  }

  private getDb() {
    if (!this.db) throw new Error("Database not initialized");
    return this.db;
  }

  // ── Collections ──────────────────────────────────────────

  async insertCollection(collection: NewCollection) {
    await this.getDb().insert(schema.collections).values(collection);
  }

  async getCollectionsWithCounts(): Promise<CollectionWithCounts[]> {
    const result = await this.getDb()
      .select({
        id: schema.collections.id,
        name: schema.collections.name,
        color: schema.collections.color,
        createdAt: schema.collections.createdAt,
        sheetCount: sql<number>`count(distinct ${schema.sheets.id})`,
        problemCount: sql<number>`count(${schema.problems.id})`,
      })
      .from(schema.collections)
      .leftJoin(
        schema.sheets,
        eq(schema.collections.id, schema.sheets.collectionId),
      )
      .leftJoin(schema.problems, eq(schema.sheets.id, schema.problems.sheetId))
      .groupBy(schema.collections.id)
      .orderBy(desc(schema.collections.createdAt));

    return result;
  }

  async getCollectionById(id: string): Promise<Collection | null> {
    const results = await this.getDb()
      .select()
      .from(schema.collections)
      .where(eq(schema.collections.id, id));
    return results[0] ?? null;
  }

  async getCollectionByName(name: string): Promise<Collection | null> {
    const results = await this.getDb()
      .select()
      .from(schema.collections)
      .where(eq(schema.collections.name, name));
    return results[0] ?? null;
  }

  async updateCollectionName(id: string, name: string) {
    await this.getDb()
      .update(schema.collections)
      .set({ name })
      .where(eq(schema.collections.id, id));
  }

  async updateCollectionColor(id: string, color: string) {
    await this.getDb()
      .update(schema.collections)
      .set({ color })
      .where(eq(schema.collections.id, id));
  }

  async deleteCollection(id: string) {
    // Get all sheets in this collection
    const sheetsInCollection = await this.getDb()
      .select({ id: schema.sheets.id })
      .from(schema.sheets)
      .where(eq(schema.sheets.collectionId, id));

    // Delete problems for each sheet
    for (const sheet of sheetsInCollection) {
      await this.getDb()
        .delete(schema.problems)
        .where(eq(schema.problems.sheetId, sheet.id));
    }

    // Delete all sheets in the collection
    await this.getDb()
      .delete(schema.sheets)
      .where(eq(schema.sheets.collectionId, id));

    // Delete the collection itself
    await this.getDb()
      .delete(schema.collections)
      .where(eq(schema.collections.id, id));
  }

  // ── Sheets ───────────────────────────────────────────────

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
        collectionId: schema.sheets.collectionId,
        createdAt: schema.sheets.createdAt,
        problemCount: sql<number>`count(${schema.problems.id})`,
      })
      .from(schema.sheets)
      .leftJoin(schema.problems, eq(schema.sheets.id, schema.problems.sheetId))
      .groupBy(schema.sheets.id)
      .orderBy(desc(schema.sheets.createdAt));

    return result;
  }

  async getStandaloneSheetsWithCounts(): Promise<SheetWithCount[]> {
    const result = await this.getDb()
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

    return result;
  }

  async getSheetsInCollectionWithCounts(
    collectionId: string,
  ): Promise<SheetWithCount[]> {
    const result = await this.getDb()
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

    return result;
  }

  async getSheetById(sheetId: string): Promise<Sheet | null> {
    const results = await this.getDb()
      .select()
      .from(schema.sheets)
      .where(eq(schema.sheets.id, sheetId));
    return results[0] ?? null;
  }

  async updateSheetName(sheetId: string, newName: string) {
    await this.getDb()
      .update(schema.sheets)
      .set({ name: newName })
      .where(eq(schema.sheets.id, sheetId));
  }

  async updateSheetCollection(sheetId: string, collectionId: string | null) {
    await this.getDb()
      .update(schema.sheets)
      .set({ collectionId })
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

  // ── Problems ─────────────────────────────────────────────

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
}

export const dbService = new DatabaseService();
