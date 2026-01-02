import type { Database } from "@tursodatabase/database-wasm/vite";

export interface Problem {
  id: string;
  sheetId: string;
  statement: string;
  state: "normal" | "processing" | "solved";
  userSolution: string | null;
  agentSolution: string | null;
  hintSteps: string | null; // JSON stringified string[]
  createdAt: number;
}

export interface Sheet {
  id: string;
  name: string;
  createdAt: number;
}

class LocalDB {
  private static instance: LocalDB;
  private db: Database | null = null;
  private initPromise: Promise<void> | null = null;
  state: "idle" | "initializing" | "ready" = "idle";

  static getInstance() {
    return (this.instance ??= new LocalDB());
  }

  async init() {
    if (this.db) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      this.state = "initializing";
      const { connect } = await import("@tursodatabase/database-wasm/vite");
      this.db = await connect("file:ulam.db");
      await this.db.exec(`
        CREATE TABLE IF NOT EXISTS sheets (
          id TEXT PRIMARY KEY,
          name TEXT,
          createdAt INTEGER
        );
        CREATE TABLE IF NOT EXISTS problems (
          id TEXT PRIMARY KEY,
          sheetId TEXT,
          statement TEXT,
          state TEXT,
          userSolution TEXT,
          agentSolution TEXT,
          hintSteps TEXT,
          createdAt INTEGER,
          FOREIGN KEY(sheetId) REFERENCES sheets(id)
        );
      `);
      this.state = "ready";
    })();
    return this.initPromise;
  }

  private async exec<T>(fn: (db: Database) => Promise<T>) {
    if (!this.db) await this.init();
    if (!this.db) throw new Error("DB not initialized");
    return fn(this.db);
  }

  async insertSheet(sheet: Sheet) {
    return this.exec(async (db) => {
      await db
        .prepare("INSERT INTO sheets (id, name, createdAt) VALUES (?, ?, ?)")
        .run(sheet.id, sheet.name, sheet.createdAt);
    });
  }

  async getSheets(): Promise<Sheet[]> {
    return this.exec(async (db) => {
      const rows = await db
        .prepare("SELECT * FROM sheets ORDER BY createdAt DESC")
        .all();
      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        createdAt: row.createdat ?? row.createdAt,
      }));
    });
  }

  async getSheetById(sheetId: string): Promise<Sheet | null> {
    return this.exec(async (db) => {
      const row = await db
        .prepare("SELECT * FROM sheets WHERE id = ?")
        .get(sheetId);
      if (!row) return null;
      return {
        id: row.id,
        name: row.name,
        createdAt: row.createdat ?? row.createdAt,
      };
    });
  }

  async insertProblems(problems: Partial<Problem>[]) {
    return this.exec(async (db) => {
      const insert = db.prepare(
        "INSERT INTO problems (id, sheetId, statement, state, userSolution, agentSolution, hintSteps, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      );
      const transaction = db.transaction(
        async (problems: Partial<Problem>[]) => {
          for (const p of problems) {
            await insert.run(
              p.id,
              p.sheetId,
              p.statement,
              p.state ?? "normal",
              p.userSolution ?? null,
              p.agentSolution ?? null,
              p.hintSteps ?? null,
              p.createdAt ?? Date.now(),
            );
          }
        },
      );
      return transaction(problems);
    });
  }

  async updateProblemAgentSolutionAndHints(
    id: string,
    agentSolution: string,
    hintSteps: string,
  ) {
    console.log("Updating problems with ", agentSolution);
    return this.exec(async (db) => {
      await db
        .prepare(
          "UPDATE problems SET agentSolution = ?, hintSteps = ?, state = 'solved' WHERE id = ?",
        )
        .run(agentSolution, hintSteps, id);
    });
  }

  async updateProblemUserSolution(id: string, userSolution: string) {
    return this.exec(async (db) => {
      await db
        .prepare("UPDATE problems SET userSolution = ? WHERE id = ?")
        .run(userSolution, id);
    });
  }

  async getProblemsBySheetId(sheetId: string): Promise<Problem[]> {
    return this.exec(async (db) => {
      const rows = await db
        .prepare(
          "SELECT * FROM problems WHERE sheetId = ? ORDER BY createdAt ASC",
        )
        .all(sheetId);
      return rows.map((row) => ({
        id: row.id,
        sheetId: row.sheetid ?? row.sheetId,
        statement: row.statement,
        state: row.state,
        userSolution: row.usersolution ?? row.userSolution,
        agentSolution: row.agentsolution ?? row.agentSolution,
        hintSteps: row.hintsteps ?? row.hintSteps,
        createdAt: row.createdat ?? row.createdAt,
      }));
    });
  }
}

export const localDb = LocalDB.getInstance();
