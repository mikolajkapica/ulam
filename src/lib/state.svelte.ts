import { browser } from "$app/environment";
import type { Database } from "@tursodatabase/database-wasm/vite";

export type NodeType = "directory" | "file" | "exercise";

export interface Node {
  id: string;
  type: NodeType;
  name: string;
  parentId: string | null;
  mimeType?: string;
  size?: number;
  content?: string;
}

class AppState {
  nodes = $state<Node[]>([]);
  selectedId = $state<string | null>(null);
  expandedIds = $state<Set<string>>(new Set());
  #llmKey = $state(browser ? (localStorage.getItem("llm_key") ?? "") : "");
  isInitialized = $state(false);

  private db: Database | null = null;
  private lock = Promise.resolve();

  constructor() {}

  selectedNode = $derived(this.nodes.find((n) => n.id === this.selectedId));

  get llmKey() {
    return this.#llmKey;
  }
  set llmKey(v: string) {
    this.#llmKey = v;
    if (browser) localStorage.setItem("llm_key", v);
  }

  async init() {
    if (!browser || this.db) return;
    const { connect } = await import("@tursodatabase/database-wasm/vite");
    this.db = await connect("file:local.db");

    // Turso WASM currently has limited support for ON DELETE CASCADE, so we handle it manually.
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
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(parent_id) REFERENCES nodes(id)
      );
    `);

    await this.refresh();
    this.isInitialized = true;
  }

  private async refresh() {
    if (!this.db) return;
    const rows = (await this.db
      .prepare(
        "SELECT id, type, name, parent_id as parentId, mime_type as mimeType, size, content FROM nodes",
      )
      .all()) as Node[];
    this.nodes = rows.sort((a, b) => {
      if (a.type !== b.type) {
        if (a.type === "directory") return -1;
        if (b.type === "directory") return 1;
        if (a.type === "file") return -1;
        if (b.type === "file") return 1;
      }
      return a.name.localeCompare(b.name);
    });
  }

  private async transaction<T>(fn: (db: Database) => Promise<T>): Promise<T> {
    const next = this.lock.then(() => fn(this.db!));
    this.lock = next.then(() => {}).catch(() => {});
    const result = await next;
    await this.refresh();
    return result;
  }

  async upload(files: File[], parentId: string | null = null) {
    return this.transaction(async (db) => {
      for (const file of files) {
        const id = crypto.randomUUID();
        const bytes = new Uint8Array(await file.arrayBuffer());
        await db
          .prepare(
            "INSERT INTO nodes (id, type, name, parent_id, bytes, mime_type, size) VALUES (?, 'file', ?, ?, ?, ?, ?)",
          )
          .run(id, file.name, parentId, bytes, file.type, file.size);

        // Default exercises for new files
        for (let i = 1; i <= 5; i++) {
          await db
            .prepare(
              "INSERT INTO nodes (id, type, name, parent_id) VALUES (?, 'exercise', ?, ?)",
            )
            .run(crypto.randomUUID(), `Question ${i}`, id);
        }
      }
    });
  }

  async createDirectory(name: string, parentId: string | null = null) {
    return this.transaction(async (db) => {
      await db
        .prepare(
          "INSERT INTO nodes (id, type, name, parent_id) VALUES (?, 'directory', ?, ?)",
        )
        .run(crypto.randomUUID(), name, parentId);
    });
  }

  async updateNode(id: string, patch: Partial<Node>) {
    return this.transaction(async (db) => {
      const keys = Object.keys(patch).filter(
        (k) => patch[k as keyof Node] !== undefined,
      );
      if (!keys.length) return;
      const sqlMap: Record<string, string> = {
        parentId: "parent_id",
        mimeType: "mime_type",
      };
      const sets = keys.map((k) => `${sqlMap[k] || k} = ?`).join(", ");
      const vals = keys.map((k) => patch[k as keyof Node]);
      await db
        .prepare(`UPDATE nodes SET ${sets} WHERE id = ?`)
        .run(...vals, id);
    });
  }

  async moveNodes(updates: { id: string; parentId: string | null }[]) {
    return this.transaction(async (db) => {
      const stmt = db.prepare("UPDATE nodes SET parent_id = ? WHERE id = ?");
      for (const { id, parentId } of updates) {
        await stmt.run(parentId, id);
      }
    });
  }

  async deleteNode(id: string) {
    return this.transaction(async (db) => {
      const ids: string[] = [];
      const collect = (pid: string) => {
        ids.push(pid);
        this.nodes
          .filter((n) => n.parentId === pid)
          .forEach((c) => collect(c.id));
      };
      collect(id);

      const stmt = db.prepare("DELETE FROM nodes WHERE id = ?");
      for (const i of ids.reverse()) {
        await stmt.run(i);
      }

      if (this.selectedId && ids.includes(this.selectedId)) {
        this.select(null);
      }
    });
  }

  select(id: string | null) {
    this.selectedId = id;
  }

  toggleExpand(id: string) {
    if (this.expandedIds.has(id)) this.expandedIds.delete(id);
    else this.expandedIds.add(id);
    this.expandedIds = new Set(this.expandedIds);
  }

  setExpanded(id: string, expanded: boolean) {
    if (expanded) this.expandedIds.add(id);
    else this.expandedIds.delete(id);
    this.expandedIds = new Set(this.expandedIds);
  }

  async getBytes(id: string) {
    if (!this.db) return null;
    const res = (await this.db
      .prepare("SELECT bytes FROM nodes WHERE id = ?")
      .all(id)) as { bytes: Uint8Array }[];
    return res[0]?.bytes;
  }
}

export const appState = new AppState();
