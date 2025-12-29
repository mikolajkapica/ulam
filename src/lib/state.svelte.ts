import { browser } from "$app/environment";
import type { Database } from "@tursodatabase/database-wasm/vite";

export type NodeType = "directory" | "file" | "exercise";

interface NodeRow {
  id: string;
  type: string;
  name: string;
  parent_id: string | null;
  mime_type?: string;
  size?: number;
  content?: string;
  sort_order: number;
}

export interface Node {
  id: string;
  type: NodeType;
  name: string;
  parentId: string | null;
  bytes?: Uint8Array;
  mimeType?: string;
  size?: number;
  content?: string;
  sortOrder: number;
}

class UploadState {
  // Use a private state for nodes to prevent hydration mismatches.
  // The server will always see an empty array.
  #nodes = $state<Node[]>([]);
  #isHydrated = $state(false);
  #selectedNodeId = $state<string | null>(null);
  #expandedIds = $state<Set<string>>(new Set());
  #llmKey = $state<string>("");

  isInitializing = $state(true);

  constructor() {
    if (browser) {
      const savedExpanded = localStorage.getItem("expanded_nodes");
      if (savedExpanded) {
        try {
          this.#expandedIds = new Set(JSON.parse(savedExpanded));
        } catch (e) {
          console.error("Failed to parse expanded nodes:", e);
        }
      }

      const savedTree = localStorage.getItem("tree_cache");
      if (savedTree) {
        try {
          this.#nodes = JSON.parse(savedTree);
          this.#isHydrated = true;
        } catch (e) {
          console.error("Failed to parse cached tree:", e);
        }
      }

      const savedSelected = localStorage.getItem("selected_node_id");
      if (savedSelected) {
        this.#selectedNodeId = savedSelected;
      }

      const savedKey = localStorage.getItem("llm_api_key");
      if (savedKey) {
        this.#llmKey = savedKey;
      }
    }
  }

  private db: Database | null = null;
  private initPromise: Promise<void> | null = null;
  private lock: Promise<void> = Promise.resolve();

  /**
   * Turso WASM database is not thread-safe. All operations must be serialized
   * to prevent Rust RefCell panics ("already borrowed: BorrowMutError").
   */
  private async withLock<T>(fn: () => Promise<T>): Promise<T> {
    const nextLock = this.lock.then(fn);
    this.lock = nextLock.then(
      () => {},
      () => {},
    );
    return nextLock;
  }

  // Reactive getter that returns an empty array on the server and real data on the client
  get nodes() {
    if (!this.#isHydrated) return [];
    return this.#nodes;
  }

  get selectedNodeId() {
    return this.#selectedNodeId;
  }

  set selectedNodeId(id: string | null) {
    this.#selectedNodeId = id;
    if (browser) {
      if (id) {
        localStorage.setItem("selected_node_id", id);
      } else {
        localStorage.removeItem("selected_node_id");
      }
    }
  }

  get llmKey() {
    return this.#llmKey;
  }

  set llmKey(value: string) {
    this.#llmKey = value;
    if (browser) {
      localStorage.setItem("llm_api_key", value);
    }
  }

  get selectedNode() {
    return this.#nodes.find((n) => n.id === this.#selectedNodeId) ?? null;
  }

  isExpanded(id: string) {
    return this.#expandedIds.has(id);
  }

  private saveExpanded() {
    if (!browser) return;
    localStorage.setItem(
      "expanded_nodes",
      JSON.stringify(Array.from(this.#expandedIds)),
    );
  }

  toggleExpanded(id: string) {
    if (this.#expandedIds.has(id)) {
      this.#expandedIds.delete(id);
    } else {
      this.#expandedIds.add(id);
    }
    this.#expandedIds = new Set(this.#expandedIds);
    this.saveExpanded();
  }

  setExpanded(id: string, expanded: boolean) {
    if (expanded) {
      this.#expandedIds.add(id);
    } else {
      this.#expandedIds.delete(id);
    }
    this.#expandedIds = new Set(this.#expandedIds);
    this.saveExpanded();
  }

  private saveTree() {
    if (!browser) return;
    const treeData = this.#nodes.map((n) => ({
      id: n.id,
      type: n.type,
      name: n.name,
      parentId: n.parentId,
      content: n.content,
      mimeType: n.mimeType,
      size: n.size,
      sortOrder: n.sortOrder,
    }));
    localStorage.setItem("tree_cache", JSON.stringify(treeData));
  }

  async init() {
    // Database-wasm relies on browser APIs (OPFS/IndexedDB).
    if (!browser) return;
    if (this.db) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.withLock(async () => {
      try {
        const { connect } = await import("@tursodatabase/database-wasm/vite");
        this.db = await connect("file:local.db");

        // Use exec for statements that don't return rows to minimize lock duration.
        await this.db.exec("PRAGMA foreign_keys = ON;");

        // The WASM version of Turso doesn't support ON DELETE CASCADE.
        // We need to recreate the table if it was previously created with it.
        const tableSchema = (await this.db
          .prepare("SELECT sql FROM sqlite_master WHERE name = 'nodes';")
          .all()) as { sql: string }[];
        if (
          tableSchema &&
          tableSchema.length > 0 &&
          tableSchema[0]?.sql?.toUpperCase().includes("CASCADE")
        ) {
          await this.db.exec("DROP TABLE nodes;");
        }

        await this.db.exec(`
          CREATE TABLE IF NOT EXISTS nodes (
            id TEXT PRIMARY KEY,
            type TEXT NOT NULL,
            name TEXT NOT NULL,
            parent_id TEXT,
            bytes BLOB,
            mime_type TEXT,
            size INTEGER,
            content TEXT,
            sort_order INTEGER DEFAULT 0,
            upload_time DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(parent_id) REFERENCES nodes(id)
          );
        `);

        // Check if sort_order column exists (for existing databases)
        const columns = (await this.db
          .prepare("PRAGMA table_info(nodes);")
          .all()) as { name: string }[];
        if (!columns.some((c) => c.name === "sort_order")) {
          try {
            await this.db.exec(
              "ALTER TABLE nodes ADD COLUMN sort_order INTEGER DEFAULT 0;",
            );
          } catch (err) {
            console.error("Failed to add sort_order column:", err);
          }
        }

        // Migrate from legacy schema if it exists.
        try {
          const tableCheck = (await this.db
            .prepare(
              "SELECT name FROM sqlite_master WHERE type='table' AND name='uploads';",
            )
            .all()) as { name: string }[];

          if (tableCheck && tableCheck.length > 0) {
            const uploads = (await this.db
              .prepare("SELECT * FROM uploads;")
              .all()) as {
              filename?: string;
              bytes?: Uint8Array;
              size?: number;
            }[];
            if (uploads && uploads.length > 0) {
              for (const upload of uploads) {
                await this.db
                  .prepare(
                    "INSERT INTO nodes (id, type, name, parent_id, bytes, mime_type, size) VALUES (?, ?, ?, ?, ?, ?, ?);",
                  )
                  .run(
                    crypto.randomUUID(),
                    "file",
                    upload.filename || "unnamed",
                    null,
                    upload.bytes,
                    "application/pdf",
                    upload.size,
                  );
              }
            }
            await this.db.exec("DROP TABLE IF EXISTS uploads;");
          }
        } catch (migrationErr) {
          console.error("Migration failed:", migrationErr);
        }

        const allNodes = (await this.db
          .prepare(
            "SELECT id, type, name, parent_id, mime_type, size, content, sort_order FROM nodes ORDER BY sort_order ASC, upload_time ASC;",
          )
          .all()) as NodeRow[];

        // Update the underlying state
        this.#nodes = allNodes.map((n) => ({
          id: n.id,
          type: n.type as NodeType,
          name: n.name,
          parentId: n.parent_id,
          mimeType: n.mime_type,
          size: n.size,
          content: n.content,
          sortOrder: n.sort_order,
        }));

        // Ensure all existing files have 5 placeholder questions
        const fileNodes = this.#nodes.filter((n) => n.type === "file");
        for (const file of fileNodes) {
          const existingExercises = this.#nodes.filter(
            (n) => n.parentId === file.id && n.type === "exercise",
          );
          if (existingExercises.length === 0) {
            for (let i = 1; i <= 5; i++) {
              const exerciseId = crypto.randomUUID();
              const exerciseName = `Question ${i}`;
              const exerciseSortOrder = i - 1;
              await this.db
                .prepare(
                  "INSERT INTO nodes (id, type, name, parent_id, sort_order) VALUES (?, ?, ?, ?, ?);",
                )
                .run(
                  exerciseId,
                  "exercise",
                  exerciseName,
                  file.id,
                  exerciseSortOrder,
                );

              this.#nodes.push({
                id: exerciseId,
                type: "exercise",
                name: exerciseName,
                parentId: file.id,
                sortOrder: exerciseSortOrder,
              });
            }
          }
        }

        // Mark as hydrated so the UI can safely render the client-side data
        this.#isHydrated = true;
        this.saveTree();
      } catch (err) {
        console.error("Database initialization failed:", err);
        this.initPromise = null;
        this.db = null;
      } finally {
        this.isInitializing = false;
      }
    });

    return this.initPromise;
  }

  async upload(droppedFiles: File[], parentId: string | null = null) {
    return this.withLock(async () => {
      if (!this.db) return;

      for (const file of droppedFiles) {
        if (
          this.#nodes.some(
            (n) => n.name === file.name && n.parentId === parentId,
          )
        ) {
          continue;
        }

        const id = crypto.randomUUID();
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const sortOrder = this.#nodes.filter(
          (n) => n.parentId === parentId,
        ).length;

        await this.db
          .prepare(
            "INSERT INTO nodes (id, type, name, parent_id, bytes, mime_type, size, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?);",
          )
          .run(
            id,
            "file",
            file.name,
            parentId,
            bytes,
            file.type,
            file.size,
            sortOrder,
          );

        this.#nodes.push({
          id,
          type: "file",
          name: file.name,
          parentId,
          mimeType: file.type,
          size: file.size,
          sortOrder,
        });

        // Add 5 placeholder questions for each new file
        for (let i = 1; i <= 5; i++) {
          const exerciseId = crypto.randomUUID();
          const exerciseName = `Question ${i}`;
          const exerciseSortOrder = i - 1;
          await this.db
            .prepare(
              "INSERT INTO nodes (id, type, name, parent_id, sort_order) VALUES (?, ?, ?, ?, ?);",
            )
            .run(exerciseId, "exercise", exerciseName, id, exerciseSortOrder);

          this.#nodes.push({
            id: exerciseId,
            type: "exercise",
            name: exerciseName,
            parentId: id,
            sortOrder: exerciseSortOrder,
          });
        }
      }
      this.saveTree();
    });
  }

  async createDirectory(name: string, parentId: string | null = null) {
    return this.withLock(async () => {
      if (!this.db) return;
      const id = crypto.randomUUID();
      const sortOrder = this.#nodes.filter(
        (n) => n.parentId === parentId,
      ).length;
      await this.db
        .prepare(
          "INSERT INTO nodes (id, type, name, parent_id, sort_order) VALUES (?, ?, ?, ?, ?);",
        )
        .run(id, "directory", name, parentId, sortOrder);
      this.#nodes.push({ id, type: "directory", name, parentId, sortOrder });
      this.saveTree();
      return id;
    });
  }

  async addExercise(name: string, parentId: string, content: string = "") {
    return this.withLock(async () => {
      if (!this.db) return;
      const id = crypto.randomUUID();
      const sortOrder = this.#nodes.filter(
        (n) => n.parentId === parentId,
      ).length;
      await this.db
        .prepare(
          "INSERT INTO nodes (id, type, name, parent_id, content, sort_order) VALUES (?, ?, ?, ?, ?, ?);",
        )
        .run(id, "exercise", name, parentId, content, sortOrder);
      this.#nodes.push({
        id,
        type: "exercise",
        name,
        parentId,
        content,
        sortOrder,
      });
      this.saveTree();
      return id;
    });
  }

  async remove(idOrFile: string | File) {
    return this.withLock(async () => {
      if (!this.db) return;

      let id: string | undefined;
      if (typeof idOrFile === "string") {
        id = idOrFile;
      } else {
        id =
          (idOrFile as { nodeId?: string }).nodeId ||
          this.#nodes.find((n) => n.name === idOrFile.name)?.id;
      }

      if (!id) return;

      const idsToRemove: string[] = [];
      const collectIds = (pid: string) => {
        idsToRemove.push(pid);
        this.#nodes
          .filter((n) => n.parentId === pid)
          .forEach((child) => collectIds(child.id));
      };
      collectIds(id);

      // Delete in reverse order (children first) to satisfy foreign key constraints
      for (let i = idsToRemove.length - 1; i >= 0; i--) {
        await this.db
          .prepare("DELETE FROM nodes WHERE id = ?;")
          .run(idsToRemove[i]);
      }

      const idSet = new Set(idsToRemove);
      this.#nodes = this.#nodes.filter((n) => !idSet.has(n.id));
      this.saveTree();
    });
  }

  async getBytes(id: string): Promise<Uint8Array | undefined> {
    return this.withLock(async () => {
      if (!this.db) return undefined;
      const result = (await this.db
        .prepare("SELECT bytes FROM nodes WHERE id = ?;")
        .all(id)) as { bytes: Uint8Array }[];
      return result && result.length > 0
        ? (result[0].bytes as Uint8Array)
        : undefined;
    });
  }

  async updateNode(
    id: string,
    updates: Partial<Pick<Node, "name" | "content" | "sortOrder" | "parentId">>,
  ) {
    return this.withLock(async () => {
      if (!this.db) return;

      const dbUpdates: Record<string, string | number | null> = {};
      if (updates.name !== undefined) dbUpdates.name = updates.name;
      if (updates.content !== undefined) dbUpdates.content = updates.content;
      if (updates.sortOrder !== undefined)
        dbUpdates.sort_order = updates.sortOrder;
      if (updates.parentId !== undefined)
        dbUpdates.parent_id = updates.parentId;

      const keys = Object.keys(dbUpdates);
      if (keys.length === 0) return;

      const fields = keys.map((k) => `${k} = ?`).join(", ");
      const values = Object.values(dbUpdates);
      await this.db
        .prepare(`UPDATE nodes SET ${fields} WHERE id = ?;`)
        .run(...values, id);

      const node = this.#nodes.find((n) => n.id === id);
      if (node) {
        Object.assign(node, updates);
        this.saveTree();
      }
    });
  }

  async updateNodesOrder(
    nodeOrders: { id: string; sortOrder: number; parentId: string | null }[],
  ) {
    return this.withLock(async () => {
      if (!this.db) return;

      for (const { id, sortOrder, parentId } of nodeOrders) {
        await this.db
          .prepare(
            "UPDATE nodes SET sort_order = ?, parent_id = ? WHERE id = ?;",
          )
          .run(sortOrder, parentId, id);

        const node = this.#nodes.find((n) => n.id === id);
        if (node) {
          node.sortOrder = sortOrder;
          node.parentId = parentId;
        }
      }
      this.saveTree();
    });
  }
}

export const uploadState = new UploadState();
