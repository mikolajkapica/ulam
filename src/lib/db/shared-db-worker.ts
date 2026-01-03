/**
 * SharedWorker for multi-tab Turso WASM database access.
 *
 * This worker holds the exclusive OPFS sync access handles and coordinates
 * database operations across all connected tabs.
 */

import type { Database } from "@tursodatabase/database-wasm/vite";

console.log("[SharedWorker] Worker script loaded");

interface DbRequest {
  id: number;
  type:
    | "init"
    | "exec"
    | "prepare-run"
    | "prepare-all"
    | "prepare-get"
    | "transaction"
    | "close";
  sql?: string;
  params?: unknown[];
  statements?: { sql: string; params?: unknown[] }[];
}

interface DbResponse {
  id: number;
  success: boolean;
  result?: unknown;
  error?: string;
}

// State
let db: Database | null = null;
let initPromise: Promise<void> | null = null;
let initError: Error | null = null;
const ports: Set<MessagePort> = new Set();

async function initDatabase(): Promise<void> {
  if (db) return;
  if (initError) throw initError;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const { connect } = await import("@tursodatabase/database-wasm/vite");
      db = await connect("file:ulam.db");
      await db.exec(`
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
      console.log("[SharedWorker] Database initialized successfully");
    } catch (e) {
      initError = e instanceof Error ? e : new Error(String(e));
      console.error("[SharedWorker] Database initialization failed:", e);
      throw initError;
    }
  })();

  return initPromise;
}

async function handleRequest(request: DbRequest): Promise<unknown> {
  switch (request.type) {
    case "init": {
      await initDatabase();
      return { ready: true };
    }

    case "exec": {
      if (!db) await initDatabase();
      if (!db) throw new Error("Database not initialized");
      await db.exec(request.sql!);
      return { success: true };
    }

    case "prepare-run": {
      if (!db) await initDatabase();
      if (!db) throw new Error("Database not initialized");
      const stmt = db.prepare(request.sql!);
      const result = await stmt.run(...(request.params || []));
      return result;
    }

    case "prepare-all": {
      if (!db) await initDatabase();
      if (!db) throw new Error("Database not initialized");
      const stmt = db.prepare(request.sql!);
      const rows = await stmt.all(...(request.params || []));
      return rows;
    }

    case "prepare-get": {
      if (!db) await initDatabase();
      if (!db) throw new Error("Database not initialized");
      const stmt = db.prepare(request.sql!);
      const row = await stmt.get(...(request.params || []));
      return row;
    }

    case "transaction": {
      if (!db) await initDatabase();
      if (!db) throw new Error("Database not initialized");
      const statements = request.statements || [];
      for (const stmt of statements) {
        const prepared = db.prepare(stmt.sql);
        await prepared.run(...(stmt.params || []));
      }
      return { success: true };
    }

    case "close": {
      // Don't actually close - other tabs might be using it
      // Just acknowledge the request
      return { success: true };
    }

    default:
      throw new Error(`Unknown request type: ${(request as DbRequest).type}`);
  }
}

async function onMessage(port: MessagePort, event: MessageEvent) {
  const request = event.data as DbRequest;

  try {
    if (!request.id || !request.type) {
      console.error("[SharedWorker] Invalid request:", request);
      port.postMessage({
        id: request.id || -1,
        success: false,
        error: "Invalid request: missing id or type",
      });
      return;
    }

    const result = await handleRequest(request);
    const response: DbResponse = {
      id: request.id,
      success: true,
      result,
    };
    port.postMessage(response);
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    console.error(
      "[SharedWorker] Error handling request:",
      request.id,
      errorMessage,
    );
    const response: DbResponse = {
      id: (event.data as DbRequest).id || -1,
      success: false,
      error: errorMessage,
    };
    port.postMessage(response);
  }
}

// SharedWorker connection handler
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const self: any;

self.onconnect = (event: MessageEvent) => {
  try {
    const port = event.ports[0];
    if (!port) {
      console.error("[SharedWorker] No port in onconnect event");
      return;
    }

    ports.add(port);

    console.log(
      "[SharedWorker] New tab connected. Total connections:",
      ports.size,
    );

    port.onmessage = (e: MessageEvent) => {
      try {
        onMessage(port, e);
      } catch (error) {
        console.error(
          "[SharedWorker] Unexpected error in message handler:",
          error,
        );
      }
    };

    port.onmessageerror = (e: MessageEvent) => {
      console.error("[SharedWorker] Message error:", e);
    };

    // Handle port close (tab closed)
    port.addEventListener("close", () => {
      ports.delete(port);
      console.log(
        "[SharedWorker] Tab disconnected. Total connections:",
        ports.size,
      );
    });

    port.start();
  } catch (error) {
    console.error("[SharedWorker] Error in onconnect:", error);
  }
};

// Log when the worker starts
console.log("[SharedWorker] Database SharedWorker started");
