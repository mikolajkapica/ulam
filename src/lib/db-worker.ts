// import { connect, type Database } from "@tursodatabase/database-wasm/vite";

// let db: Database | null = null;
// let initPromise: Promise<void> | null = null;

// async function ensureDb() {
//   if (db) return db;
//   if (initPromise) {
//     await initPromise;
//     return db!;
//   }

//   initPromise = (async () => {
//     const { connect } = await import("@tursodatabase/database-wasm/vite");
//     db = await connect("file:ulam.db");
//     await db.exec(`
//       CREATE TABLE IF NOT EXISTS sheets (
//         id TEXT PRIMARY KEY,
//         name TEXT,
//         createdAt INTEGER
//       );
//       CREATE TABLE IF NOT EXISTS problems (
//         id TEXT PRIMARY KEY,
//         sheetId TEXT,
//         statement TEXT,
//         state TEXT,
//         userSolution TEXT,
//         agentSolution TEXT,
//         hintSteps TEXT,
//         createdAt INTEGER,
//         FOREIGN KEY(sheetId) REFERENCES sheets(id)
//       );
//     `);
//   })();

//   await initPromise;
//   return db!;
// }

// async function handleMessage(
//   event: MessageEvent,
//   port: MessagePort | typeof globalThis,
// ) {
//   const { type, payload, id } = event.data;

//   try {
//     const database = await ensureDb();
//     let result;

//     switch (type) {
//       case "getSheets":
//         result = await database
//           .prepare("SELECT * FROM sheets ORDER BY createdAt DESC")
//           .all();
//         break;
//       case "getSheetById":
//         result = await database
//           .prepare("SELECT * FROM sheets WHERE id = ?")
//           .get(payload.sheetId);
//         break;
//       case "insertSheet":
//         await database
//           .prepare("INSERT INTO sheets (id, name, createdAt) VALUES (?, ?, ?)")
//           .run(payload.id, payload.name, payload.createdAt);
//         break;
//       case "getProblemsBySheetId":
//         result = await database
//           .prepare(
//             "SELECT * FROM problems WHERE sheetId = ? ORDER BY createdAt ASC",
//           )
//           .all(payload.sheetId);
//         break;
//       case "insertProblems":
//         const insert = database.prepare(
//           "INSERT INTO problems (id, sheetId, statement, state, userSolution, agentSolution, hintSteps, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
//         );
//         const tx = database.transaction(async (problems: any[]) => {
//           for (const p of problems) {
//             await insert.run(
//               p.id,
//               p.sheetId,
//               p.statement,
//               p.state ?? "normal",
//               p.userSolution ?? null,
//               p.agentSolution ?? null,
//               p.hintSteps ?? null,
//               p.createdAt ?? Date.now(),
//             );
//           }
//         });
//         await tx(payload.problems);
//         break;
//       case "updateProblemAgentSolutionAndHints":
//         await database
//           .prepare(
//             "UPDATE problems SET agentSolution = ?, hintSteps = ?, state = 'solved' WHERE id = ?",
//           )
//           .run(payload.agentSolution, payload.hintSteps, payload.id);
//         break;
//       case "updateProblemUserSolution":
//         await database
//           .prepare("UPDATE problems SET userSolution = ? WHERE id = ?")
//           .run(payload.userSolution, payload.id);
//         break;
//       default:
//         throw new Error(`Unknown message type: ${type}`);
//     }

//     port.postMessage({ id, result });
//   } catch (error: any) {
//     console.error("Worker error:", error);
//     port.postMessage({ id, error: error.message });
//   }
// }

// // @ts-ignore
// if (typeof onconnect !== "undefined") {
//   // @ts-ignore
//   onconnect = (e: MessageEvent) => {
//     const port = e.ports[0];
//     port.onmessage = (event: MessageEvent) => handleMessage(event, port);
//     port.start();
//   };
// } else {
//   // Fallback for regular Worker
//   onmessage = (event: MessageEvent) => handleMessage(event, self);
// }
