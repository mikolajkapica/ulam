/**
 * SharedWorker for multi-tab Turso WASM database access.
 *
 * This worker holds the exclusive OPFS sync access handles and coordinates
 * database operations across all connected tabs.
 */

let db = null;
let initPromise = null;
let initError = null;
const ports = new Set();

async function initDatabase() {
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

async function handleRequest(request) {
  switch (request.type) {
    case "init": {
      await initDatabase();
      return { ready: true };
    }

    case "exec": {
      if (!db) await initDatabase();
      if (!db) throw new Error("Database not initialized");
      await db.exec(request.sql);
      return { success: true };
    }

    case "prepare-run": {
      if (!db) await initDatabase();
      if (!db) throw new Error("Database not initialized");
      const stmt = db.prepare(request.sql);
      const result = await stmt.run(...(request.params || []));
      return result;
    }

    case "prepare-all": {
      if (!db) await initDatabase();
      if (!db) throw new Error("Database not initialized");
      const stmt = db.prepare(request.sql);
      const rows = await stmt.all(...(request.params || []));
      return rows;
    }

    case "prepare-get": {
      if (!db) await initDatabase();
      if (!db) throw new Error("Database not initialized");
      const stmt = db.prepare(request.sql);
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
      return { success: true };
    }

    default:
      throw new Error(`Unknown request type: ${request.type}`);
  }
}

async function onMessage(port, event) {
  const request = event.data;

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

    console.log("[SharedWorker] Handling request:", request.type, request.id);

    const result = await handleRequest(request);
    console.log(
      "[SharedWorker] Request result type:",
      typeof result,
      "is array:",
      Array.isArray(result),
    );

    // Ensure result is serializable - convert to plain object if needed
    let serializableResult = result;
    if (result && typeof result === "object") {
      try {
        // Test if it's serializable by attempting to stringify
        const stringified = JSON.stringify(result);
        console.log(
          "[SharedWorker] Result is serializable, length:",
          stringified.length,
        );
      } catch (e) {
        // If not serializable, convert to plain object with only safe properties
        console.warn("[SharedWorker] Result not serializable, converting:", e);
        if (Array.isArray(result)) {
          serializableResult = result.map((item) =>
            item && typeof item === "object" ? Object.assign({}, item) : item,
          );
        } else {
          serializableResult = Object.assign({}, result);
        }
      }
    }

    const response = {
      id: request.id,
      success: true,
      result: serializableResult,
    };
    console.log("[SharedWorker] Sending response for request:", request.id);
    port.postMessage(response);
    console.log("[SharedWorker] Response sent successfully");
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    console.error(
      "[SharedWorker] Error handling request:",
      request.id,
      errorMessage,
    );
    const response = {
      id: event.data.id || -1,
      success: false,
      error: errorMessage,
    };
    port.postMessage(response);
  }
}

// SharedWorker connection handler
self.onconnect = (event) => {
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

    port.onmessage = (e) => {
      try {
        onMessage(port, e);
      } catch (error) {
        console.error(
          "[SharedWorker] Unexpected error in message handler:",
          error,
        );
      }
    };

    port.onmessageerror = (e) => {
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

console.log("[SharedWorker] Database SharedWorker started");
