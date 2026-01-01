import { browser } from "$app/environment";
import type { Database } from "@tursodatabase/database-wasm/vite";

export interface StoredProblem {
  id: string;
  sheetId: string;
  statement: string;
  state: string;
  createdAt: number;
}

export interface StoredSheet {
  id: string;
  name: string;
  createdAt: number;
}

export interface StoredSolution {
  id: string;
  problemId: string;
  solution: string;
  hintSteps: string;
  createdAt: number;
}

class LocalDB {
  private static instance: LocalDB;
  private db: Database | null = null;
  private initPromise: Promise<void> | null = null;

  static getInstance() {
    return (this.instance ??= new LocalDB());
  }

  async init() {
    if (!browser || this.db) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const { connect } = await import("@tursodatabase/database-wasm/vite");
      this.db = await connect("file:ulam.db");
      await this.db.exec(`
        CREATE TABLE IF NOT EXISTS problem_sheets (
          id TEXT PRIMARY KEY,
          name TEXT,
          createdAt INTEGER
        );
        CREATE TABLE IF NOT EXISTS problems (
          id TEXT PRIMARY KEY,
          sheetId TEXT,
          statement TEXT,
          state TEXT,
          createdAt INTEGER,
          FOREIGN KEY(sheetId) REFERENCES problem_sheets(id)
        );
        CREATE TABLE IF NOT EXISTS solutions (
          id TEXT PRIMARY KEY,
          problemId TEXT UNIQUE,
          solution TEXT,
          hintSteps TEXT,
          createdAt INTEGER
        );
      `);

      // Migration: Add sheetId to problems if it doesn't exist
      try {
        const tableInfo = (await this.db
          .prepare("PRAGMA table_info(problems)")
          .all()) as { name: string }[];
        const hasSheetId = tableInfo.some((col) => col.name === "sheetId");
        if (!hasSheetId) {
          await this.db.exec("ALTER TABLE problems ADD COLUMN sheetId TEXT;");
        }
      } catch (e) {
        console.error("Migration error:", e);
      }
    })();
    return this.initPromise;
  }

  private async exec<T>(fn: (db: Database) => Promise<T>): Promise<T> {
    if (!this.db) await this.init();
    if (!this.db) throw new Error("DB not initialized");
    return fn(this.db);
  }

  async getAllProblems(sheetId?: string): Promise<StoredProblem[]> {
    return this.exec(async (db) => {
      let problems: StoredProblem[];
      if (sheetId) {
        problems = (await db
          .prepare(
            "SELECT * FROM problems WHERE sheetId = ? ORDER BY createdAt DESC",
          )
          .all(sheetId)) as unknown as StoredProblem[];
      } else {
        problems = (await db
          .prepare("SELECT * FROM problems ORDER BY createdAt DESC")
          .all()) as unknown as StoredProblem[];
      }
      console.log(
        "Retrieved problems with createdAt values:",
        problems.map((p) => p.createdAt),
      );
      return problems;
    });
  }

  async getSheets(): Promise<StoredSheet[]> {
    return this.exec(async (db) => {
      const sheets = (await db
        .prepare("SELECT * FROM problem_sheets ORDER BY createdAt DESC")
        .all()) as unknown as StoredSheet[];
      console.log(
        "Retrieved sheets with createdAt values:",
        sheets.map((s) => s.createdAt),
      );
      return sheets;
    });
  }

  async insertSheet(sheet: StoredSheet) {
    console.log(
      `Inserting sheet ${sheet.id} with createdAt: ${sheet.createdAt}`,
    );
    return this.exec(async (db) => {
      await db
        .prepare(
          "INSERT INTO problem_sheets (id, name, createdAt) VALUES (?, ?, ?)",
        )
        .run(sheet.id, sheet.name, sheet.createdAt);
    });
  }

  async insertProblem(
    p: Partial<StoredProblem> & { id: string; sheetId: string },
  ) {
    return this.exec(async (db) => {
      await db
        .prepare(
          `
        INSERT INTO problems (id, sheetId, statement, state, createdAt)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
        sheetId=excluded.sheetId,
        statement=excluded.statement,
        state=excluded.state,
        createdAt=excluded.createdAt
      `,
        )
        .run(p.id, p.sheetId, p.statement, p.state, p.createdAt);
      console.log("Inserted problem with createdAt:", p.createdAt);
    });
  }

  async updateProblemState(id: string, state: string) {
    return this.exec(async (db) => {
      await db
        .prepare("UPDATE problems SET state = ? WHERE id = ?")
        .run(state, id);
    });
  }

  async insertSolution(s: StoredSolution) {
    return this.exec(async (db) => {
      await db
        .prepare(
          `
        INSERT INTO solutions (id, problemId, solution, hintSteps, createdAt)
        VALUES (?, ?, ?, ?, ?)
      `,
        )
        .run(s.id, s.problemId, s.solution, s.hintSteps, s.createdAt);
    });
  }

  async getSolutionByProblemId(
    problemId: string,
  ): Promise<StoredSolution | null> {
    return this.exec(async (db) => {
      const res = await db
        .prepare("SELECT * FROM solutions WHERE problemId = ?")
        .all(problemId);
      return (res[0] as unknown as StoredSolution) || null;
    });
  }
}

export const localDb = LocalDB.getInstance();
