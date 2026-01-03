import { sharedDbClient } from "./db/shared-db-client";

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
  private initPromise: Promise<void> | null = null;
  state: "idle" | "initializing" | "ready" = "idle";

  static getInstance() {
    return (this.instance ??= new LocalDB());
  }

  async init() {
    if (this.state === "ready") return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      this.state = "initializing";
      await sharedDbClient.init();
      this.state = "ready";
    })();
    return this.initPromise;
  }

  private async exec<T>(fn: () => Promise<T>) {
    if (this.state !== "ready") await this.init();
    return fn();
  }

  async insertSheet(sheet: Sheet) {
    return this.exec(async () => {
      await sharedDbClient.run(
        "INSERT INTO sheets (id, name, createdAt) VALUES (?, ?, ?)",
        sheet.id,
        sheet.name,
        sheet.createdAt,
      );
    });
  }

  async getSheets(): Promise<Sheet[]> {
    return this.exec(async () => {
      const rows = await sharedDbClient.all<Record<string, unknown>>(
        "SELECT * FROM sheets ORDER BY createdAt DESC",
      );
      return rows.map((row) => ({
        id: row.id as string,
        name: row.name as string,
        createdAt: (row.createdat ?? row.createdAt) as number,
      }));
    });
  }

  async getSheetById(sheetId: string): Promise<Sheet | null> {
    return this.exec(async () => {
      const row = await sharedDbClient.get<Record<string, unknown>>(
        "SELECT * FROM sheets WHERE id = ?",
        sheetId,
      );
      if (!row) return null;
      return {
        id: row.id as string,
        name: row.name as string,
        createdAt: (row.createdat ?? row.createdAt) as number,
      };
    });
  }

  async insertProblems(problems: Partial<Problem>[]) {
    return this.exec(async () => {
      const statements = problems.map((p) => ({
        sql: "INSERT INTO problems (id, sheetId, statement, state, userSolution, agentSolution, hintSteps, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        params: [
          p.id,
          p.sheetId,
          p.statement,
          p.state ?? "normal",
          p.userSolution ?? null,
          p.agentSolution ?? null,
          p.hintSteps ?? null,
          p.createdAt ?? Date.now(),
        ],
      }));
      await sharedDbClient.transaction(statements);
    });
  }

  async updateProblemAgentSolutionAndHints(
    id: string,
    agentSolution: string,
    hintSteps: string,
  ) {
    console.log("Updating problems with ", agentSolution);
    return this.exec(async () => {
      await sharedDbClient.run(
        "UPDATE problems SET agentSolution = ?, hintSteps = ?, state = 'solved' WHERE id = ?",
        agentSolution,
        hintSteps,
        id,
      );
    });
  }

  async updateProblemUserSolution(id: string, userSolution: string) {
    return this.exec(async () => {
      await sharedDbClient.run(
        "UPDATE problems SET userSolution = ? WHERE id = ?",
        userSolution,
        id,
      );
    });
  }

  async getProblemsBySheetId(sheetId: string): Promise<Problem[]> {
    return this.exec(async () => {
      const rows = await sharedDbClient.all<Record<string, unknown>>(
        "SELECT * FROM problems WHERE sheetId = ? ORDER BY createdAt ASC",
        sheetId,
      );
      return rows.map((row) => ({
        id: row.id as string,
        sheetId: (row.sheetid ?? row.sheetId) as string,
        statement: row.statement as string,
        state: row.state as "normal" | "processing" | "solved",
        userSolution: (row.usersolution ?? row.userSolution) as string | null,
        agentSolution: (row.agentsolution ?? row.agentSolution) as
          | string
          | null,
        hintSteps: (row.hintsteps ?? row.hintSteps) as string | null,
        createdAt: (row.createdat ?? row.createdAt) as number,
      }));
    });
  }
}

export const localDb = LocalDB.getInstance();
