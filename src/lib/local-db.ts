import { browser } from "$app/environment";
import type { Database } from "@tursodatabase/database-wasm/vite";

export interface StoredProblem {
  id: string;
  statement: string;
  state: string;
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
        CREATE TABLE IF NOT EXISTS problems (
          id TEXT PRIMARY KEY,
          statement TEXT,
          state TEXT,
          createdAt INTEGER
        );
        CREATE TABLE IF NOT EXISTS solutions (
          id TEXT PRIMARY KEY,
          problemId TEXT UNIQUE,
          solution TEXT,
          hintSteps TEXT,
          createdAt INTEGER
        );
      `);
    })();
    return this.initPromise;
  }

  private async exec<T>(fn: (db: Database) => Promise<T>): Promise<T> {
    if (!this.db) await this.init();
    if (!this.db) throw new Error("DB not initialized");
    return fn(this.db);
  }

  async getAllProblems(): Promise<StoredProblem[]> {
    return this.exec(
      async (db) =>
        (await db
          .prepare("SELECT * FROM problems ORDER BY createdAt DESC")
          .all()) as unknown as StoredProblem[],
    );
  }

  async insertProblem(p: Partial<StoredProblem> & { id: string }) {
    return this.exec(async (db) => {
      await db
        .prepare(
          `
        INSERT INTO problems (id, statement, state, createdAt)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
        statement=excluded.statement,
        state=excluded.state
      `,
        )
        .run(p.id, p.statement, p.state, p.createdAt);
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
