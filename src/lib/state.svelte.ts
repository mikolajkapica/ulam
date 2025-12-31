import { browser } from "$app/environment";
import type { Database } from "@tursodatabase/database-wasm/vite";
import { toast } from "svelte-sonner";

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

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatSession {
  messages: ChatMessage[];
  isLoading: boolean;
}

class AppState {
  nodes = $state<Node[]>([]);
  selectedId = $state<string | null>(null);
  chatSessions = $state<Record<string, ChatSession>>({});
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

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        node_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(node_id) REFERENCES nodes(id)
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

    const msgRows = (await this.db
      .prepare(
        "SELECT node_id, role, content FROM messages ORDER BY created_at ASC",
      )
      .all()) as {
      node_id: string;
      role: "user" | "assistant";
      content: string;
    }[];

    const sessions: Record<string, ChatSession> = {};
    for (const msg of msgRows) {
      if (!sessions[msg.node_id]) {
        sessions[msg.node_id] = { messages: [], isLoading: false };
      }
      sessions[msg.node_id].messages.push({
        role: msg.role,
        content: msg.content,
      });
    }
    this.chatSessions = sessions;
  }

  private async transaction<T>(fn: (db: Database) => Promise<T>): Promise<T> {
    const next = this.lock.then(() => fn(this.db!));
    this.lock = next.then(() => {}).catch(() => {});
    const result = await next;
    await this.refresh();
    return result;
  }

  async upload(files: File[], parentId: string | null = null) {
    for (const file of files) {
      const id = crypto.randomUUID();
      const bytes = new Uint8Array(await file.arrayBuffer());

      await this.transaction(async (db) => {
        await db
          .prepare(
            "INSERT INTO nodes (id, type, name, parent_id, bytes, mime_type, size) VALUES (?, 'file', ?, ?, ?, ?, ?)",
          )
          .run(id, file.name, parentId, bytes, file.type, file.size);
      });
      toast.success(`Uploaded ${file.name}`);

      // Extract exercises using LLM
      const toastId = toast.loading(
        `Extracting exercises from ${file.name}...`,
      );
      try {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            // Remove data URL prefix
            const b64 = result.split(",")[1];
            resolve(b64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const response = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            file: {
              data: base64,
              mimeType: file.type,
            },
            apiKey: this.llmKey,
          }),
        });

        if (response.ok) {
          const { exercises } = await response.json();
          if (Array.isArray(exercises)) {
            await this.transaction(async (db) => {
              for (let i = 0; i < exercises.length; i++) {
                const content = exercises[i];
                const name =
                  content.length > 60
                    ? content.slice(0, 57).trim() + "..."
                    : content;
                await db
                  .prepare(
                    "INSERT INTO nodes (id, type, name, parent_id, content) VALUES (?, 'exercise', ?, ?, ?)",
                  )
                  .run(crypto.randomUUID(), name, id, content);
              }
            });
            toast.success(`Extracted ${exercises.length} exercises`, {
              id: toastId,
            });
          }
        } else {
          toast.error(`Failed to extract exercises`, { id: toastId });
        }
      } catch (error) {
        console.error("Failed to extract exercises:", error);
        toast.error(`Failed to extract exercises`, { id: toastId });
      }
    }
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
      const msgStmt = db.prepare("DELETE FROM messages WHERE node_id = ?");
      for (const i of ids.reverse()) {
        await msgStmt.run(i);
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

  getChatSession(id: string): ChatSession {
    return (
      this.chatSessions[id] ?? {
        messages: [],
        isLoading: false,
      }
    );
  }

  async sendChatMessage(nodeId: string, input: string) {
    const node = this.nodes.find((n) => n.id === nodeId);
    if (!node || !input.trim()) return;

    if (!this.chatSessions[nodeId]) {
      this.chatSessions[nodeId] = {
        messages: [],
        isLoading: false,
      };
    }
    const session = this.chatSessions[nodeId];
    if (session.isLoading) return;

    const userContent = input.trim();
    session.messages = [
      ...session.messages,
      { role: "user", content: userContent },
    ];
    await this.db
      ?.prepare(
        "INSERT INTO messages (id, node_id, role, content) VALUES (?, ?, 'user', ?)",
      )
      .run(crypto.randomUUID(), nodeId, userContent);

    session.isLoading = true;

    try {
      session.messages = [
        ...session.messages,
        { role: "assistant", content: "" },
      ];

      // Handle mentions @name to include related context
      const documents = [
        {
          type: "text",
          content: `Primary Exercise (${node.name}):\n${node.content}`,
        },
      ];

      for (const mentionedNode of this.nodes) {
        if (mentionedNode.id === nodeId) continue;

        if (input.includes(`@${mentionedNode.name}`)) {
          if (mentionedNode.content) {
            documents.push({
              type: "text",
              content: `Mentioned Context (${mentionedNode.name}):\n${mentionedNode.content}`,
            });
          } else if (mentionedNode.type === "file") {
            // If a file is mentioned, include its extracted exercises as context
            this.nodes
              .filter((n) => n.parentId === mentionedNode.id && n.content)
              .forEach((ex) => {
                documents.push({
                  type: "text",
                  content: `Context from ${mentionedNode.name} (${ex.name}):\n${ex.content}`,
                });
              });
          } else if (mentionedNode.type === "directory") {
            // If a directory is mentioned, include all exercises from all files inside it
            const children = this.nodes.filter(
              (n) => n.parentId === mentionedNode.id,
            );
            for (const child of children) {
              if (child.type === "file") {
                this.nodes
                  .filter((n) => n.parentId === child.id && n.content)
                  .forEach((ex) => {
                    documents.push({
                      type: "text",
                      content: `Context from folder ${mentionedNode.name} > ${child.name} (${ex.name}):\n${ex.content}`,
                    });
                  });
              } else if (child.content) {
                documents.push({
                  type: "text",
                  content: `Context from folder ${mentionedNode.name} (${child.name}):\n${child.content}`,
                });
              }
            }
          }
        }
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: session.messages.slice(0, -1),
          data: {
            conversationId: nodeId,
            documents,
          },
        }),
      });

      if (!response.ok) throw new Error("Failed to fetch response");
      if (!response.body) return;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        buffer += chunk;
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data: ")) continue;

          try {
            const data = JSON.parse(trimmed.slice(6));
            if (data.delta) {
              assistantContent += data.delta;
              session.messages[session.messages.length - 1].content =
                assistantContent;
              // Trigger reactivity
              session.messages = [...session.messages];
            }
          } catch (e) {
            console.error("Failed to parse chunk", e);
          }
        }
      }

      await this.db
        ?.prepare(
          "INSERT INTO messages (id, node_id, role, content) VALUES (?, ?, 'assistant', ?)",
        )
        .run(crypto.randomUUID(), nodeId, assistantContent);
    } catch (e) {
      console.error(e);
      session.messages = [
        ...session.messages,
        { role: "assistant", content: "Error: Failed to get response." },
      ];
    } finally {
      session.isLoading = false;
    }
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
