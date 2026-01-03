/**
 * Multi-tab database client using BroadcastChannel for synchronization.
 *
 * One tab acts as the "leader" and holds the database connection.
 * Other tabs communicate with the leader via BroadcastChannel.
 *
 * Leader election strategy:
 * - All tabs simultaneously attempt to become leader and listen for leader announcements
 * - Whichever tab successfully initializes the database becomes the leader
 * - All other tabs receive the leader-ready announcement and become followers
 * - Leader periodically re-announces itself and responds to ping requests
 * - No tab will retry becoming a leader once a leader is elected
 */

import type { Database } from "@tursodatabase/database-wasm/vite";

interface DbRequest {
  id: number;
  messageType: "db-request";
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
  messageType: "db-response";
  success: boolean;
  result?: unknown;
  error?: string;
}

interface LeaderReadyMessage {
  messageType: "leader-ready";
}

interface LeaderPingMessage {
  messageType: "leader-ping";
  requesterId: string;
}

interface LeaderPongMessage {
  messageType: "leader-pong";
  requesterId: string;
}

type Message =
  | DbRequest
  | DbResponse
  | LeaderReadyMessage
  | LeaderPingMessage
  | LeaderPongMessage;

type PendingRequest = {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
};

class SharedDbClient {
  private db: Database | null = null;
  private channel: BroadcastChannel | null = null;
  private requestId = 0;
  private pendingRequests: Map<number, PendingRequest> = new Map();
  private initPromise: Promise<void> | null = null;
  private isReady = false;
  private isLeader = false;
  private leaderElected = false;
  private clientId = crypto.randomUUID();
  private leaderAnnouncementInterval: ReturnType<typeof setInterval> | null =
    null;

  /**
   * Initialize the database client
   */
  async init(): Promise<void> {
    if (this.isReady) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<void> {
    try {
      console.log("[SharedDbClient] Starting initialization");

      // Create BroadcastChannel for multi-tab communication
      this.channel = new BroadcastChannel("turso-db-channel");
      console.log("[SharedDbClient] BroadcastChannel created");

      // Set up message handler FIRST before anything else
      this.channel.onmessage = (event: MessageEvent) => {
        const message = event.data as Message;
        this.handleMessage(message);
      };

      this.channel.onmessageerror = (event: MessageEvent) => {
        console.error("[SharedDbClient] Channel error:", event);
      };

      // First, check if there's already a leader by sending a ping
      console.log("[SharedDbClient] Checking for existing leader...");
      const existingLeader = await this.pingForLeader();

      if (existingLeader) {
        console.log(
          "[SharedDbClient] Found existing leader, becoming follower",
        );
        this.leaderElected = true;
        this.isReady = true;
        console.log("[SharedDbClient] Ready. Is leader:", this.isLeader);
        return;
      }

      console.log(
        "[SharedDbClient] No existing leader found, attempting to become leader...",
      );

      // Try to become leader
      try {
        await this.attemptLeaderElection();
        this.isReady = true;
        console.log("[SharedDbClient] Ready. Is leader:", this.isLeader);
      } catch (_leaderError) {
        // Failed to become leader, wait for leader announcement
        console.log(
          "[SharedDbClient] Failed to become leader, waiting for leader announcement...",
        );

        // Try pinging again - the leader might have just been elected
        const leaderFound = await this.pingForLeader();
        if (leaderFound) {
          console.log("[SharedDbClient] Found leader after failed election");
          this.leaderElected = true;
          this.isReady = true;
          console.log("[SharedDbClient] Ready. Is leader:", this.isLeader);
          return;
        }

        // Wait for leader-ready announcement with longer timeout
        try {
          await this.waitForLeaderAnnouncement(10000);
          this.isReady = true;
          console.log("[SharedDbClient] Ready. Is leader:", this.isLeader);
        } catch {
          throw new Error(
            "Failed to become leader and no existing leader found",
          );
        }
      }
    } catch (e) {
      this.initPromise = null;
      console.error("[SharedDbClient] Init failed:", e);
      throw e;
    }
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(message: Message): void {
    if (message.messageType === "leader-ready") {
      // Leader announcement - mark that a leader has been elected
      this.leaderElected = true;
      console.log("[SharedDbClient] Received leader-ready announcement");
    } else if (message.messageType === "leader-ping") {
      // Someone is looking for a leader
      if (this.isLeader && this.isReady) {
        console.log(
          "[SharedDbClient] Responding to leader ping from",
          message.requesterId,
        );
        const pong: LeaderPongMessage = {
          messageType: "leader-pong",
          requesterId: message.requesterId,
        };
        this.channel?.postMessage(pong);
      }
    } else if (message.messageType === "leader-pong") {
      // Response to our ping - handled by pingForLeader promise
      // This is handled via the event listener in pingForLeader
    } else if (message.messageType === "db-response") {
      // This is a response to our request
      this.handleChannelMessage(message as DbResponse);
    } else if (message.messageType === "db-request" && this.isLeader) {
      // This is a DB request and we're the leader - handle it
      this.handleLocalRequest(message as DbRequest).catch((e) => {
        console.error("[SharedDbClient] Error handling local request:", e);
      });
    }
  }

  /**
   * Ping to check if there's an existing leader
   */
  private pingForLeader(): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.channel) {
        resolve(false);
        return;
      }

      const timeoutId = setTimeout(() => {
        this.channel?.removeEventListener("message", handler);
        resolve(false);
      }, 500); // Short timeout for ping

      const handler = (event: MessageEvent) => {
        const message = event.data as Message;
        if (
          message.messageType === "leader-pong" &&
          message.requesterId === this.clientId
        ) {
          clearTimeout(timeoutId);
          this.channel?.removeEventListener("message", handler);
          resolve(true);
        } else if (message.messageType === "leader-ready") {
          // Also accept leader-ready as proof of leader existence
          clearTimeout(timeoutId);
          this.channel?.removeEventListener("message", handler);
          resolve(true);
        }
      };

      this.channel.addEventListener("message", handler);

      const ping: LeaderPingMessage = {
        messageType: "leader-ping",
        requesterId: this.clientId,
      };
      this.channel.postMessage(ping);
    });
  }

  /**
   * Attempt to become the leader by initializing the database.
   * Only one tab can succeed at this - the others will get OPFS errors.
   */
  private async attemptLeaderElection(): Promise<void> {
    try {
      console.log("[SharedDbClient] Attempting to become leader...");

      // Try to initialize the database
      const { connect } = await import("@tursodatabase/database-wasm/vite");
      this.db = await connect("file:ulam.db");

      // Create tables if needed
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

      this.isLeader = true;
      this.leaderElected = true;
      console.log("[SharedDbClient] Successfully became leader");

      // Announce leadership to all tabs multiple times to ensure delivery
      this.announceLeadership();

      // Set up periodic re-announcement
      this.leaderAnnouncementInterval = setInterval(() => {
        this.announceLeadership();
      }, 2000); // Re-announce every 2 seconds
    } catch (e) {
      // Failed to become leader - this is expected for all but one tab
      const errorMsg = e instanceof Error ? e.message : String(e);
      console.log("[SharedDbClient] Could not become leader:", errorMsg);
      throw e;
    }
  }

  /**
   * Announce leadership to all tabs
   */
  private announceLeadership(): void {
    if (this.channel && this.isLeader) {
      const announcement: LeaderReadyMessage = {
        messageType: "leader-ready",
      };
      this.channel.postMessage(announcement);
      console.log("[SharedDbClient] Announced leader-ready to all tabs");
    }
  }

  /**
   * Wait for an existing leader to announce itself via BroadcastChannel.
   * This completes when we receive a leader-ready message.
   */
  private waitForLeaderAnnouncement(timeoutMs: number = 5000): Promise<void> {
    return new Promise((resolve, reject) => {
      // Check if leader already elected
      if (this.leaderElected) {
        resolve();
        return;
      }

      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const handler = (event: MessageEvent) => {
        const message = event.data as Message;
        if (
          message.messageType === "leader-ready" ||
          message.messageType === "leader-pong"
        ) {
          console.log(
            "[SharedDbClient] Received leader announcement in waitForLeaderAnnouncement",
          );
          this.leaderElected = true;
          if (timeoutId !== null) {
            clearTimeout(timeoutId);
          }
          if (this.channel) {
            this.channel.removeEventListener("message", handler);
          }
          resolve();
        }
      };

      // Start listening for leader announcements
      console.log(
        "[SharedDbClient] Setting up listener for leader announcement",
      );
      if (this.channel) {
        this.channel.addEventListener("message", handler);
      } else {
        console.warn("[SharedDbClient] BroadcastChannel not available");
        reject(new Error("BroadcastChannel not available"));
        return;
      }

      // Set a timeout - if no leader announces within timeout, give up
      timeoutId = setTimeout(() => {
        if (this.channel) {
          this.channel.removeEventListener("message", handler);
        }
        console.warn(
          "[SharedDbClient] Timeout waiting for leader announcement",
        );
        reject(
          new Error(
            "No leader elected within timeout. Check browser console for errors.",
          ),
        );
      }, timeoutMs);
    });
  }

  private handleChannelMessage(response: DbResponse): void {
    // Only non-leaders should process responses
    if (this.isLeader) {
      return;
    }

    const pending = this.pendingRequests.get(response.id);

    if (pending) {
      clearTimeout(pending.timeout);
      this.pendingRequests.delete(response.id);

      queueMicrotask(() => {
        if (response.success) {
          pending.resolve(response.result);
        } else {
          pending.reject(new Error(response.error || "Unknown error"));
        }
      });
    }
  }

  private async sendRequest(
    request: Omit<DbRequest, "id" | "messageType">,
  ): Promise<unknown> {
    if (!this.isReady) {
      throw new Error("SharedDbClient not initialized");
    }

    const id = ++this.requestId;
    const fullRequest: DbRequest = {
      ...request,
      id,
      messageType: "db-request",
    };

    // If we're the leader, handle locally
    if (this.isLeader) {
      return this.handleLocalRequest(fullRequest);
    }

    // Otherwise, send via BroadcastChannel
    return new Promise<unknown>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error(`Request ${id} timed out after 30s`));
      }, 30000);

      this.pendingRequests.set(id, {
        resolve,
        reject,
        timeout,
      });

      if (this.channel) {
        this.channel.postMessage(fullRequest);
      } else {
        reject(new Error("BroadcastChannel not available"));
      }
    });
  }

  private async handleLocalRequest(request: DbRequest): Promise<unknown> {
    try {
      if (!this.db) {
        throw new Error("Database not initialized");
      }

      let result: unknown;

      switch (request.type) {
        case "init":
          result = { ready: true };
          break;

        case "exec":
          await this.db.exec(request.sql!);
          result = { success: true };
          break;

        case "prepare-run": {
          const stmt = this.db.prepare(request.sql!);
          result = await stmt.run(...(request.params || []));
          break;
        }

        case "prepare-all": {
          const stmt = this.db.prepare(request.sql!);
          result = await stmt.all(...(request.params || []));
          break;
        }

        case "prepare-get": {
          const stmt = this.db.prepare(request.sql!);
          result = await stmt.get(...(request.params || []));
          break;
        }

        case "transaction": {
          const statements = request.statements || [];
          for (const stmt of statements) {
            const prepared = this.db.prepare(stmt.sql);
            await prepared.run(...(stmt.params || []));
          }
          result = { success: true };
          break;
        }

        case "close":
          result = { success: true };
          break;

        default:
          throw new Error(`Unknown request type: ${request.type}`);
      }

      // Broadcast response to all tabs
      if (this.channel) {
        const response: DbResponse = {
          id: request.id,
          messageType: "db-response",
          success: true,
          result,
        };
        this.channel.postMessage(response);
      }

      return result;
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      console.error(
        "[SharedDbClient] Error in local request handler:",
        errorMessage,
      );

      // Broadcast error response to all tabs
      if (this.channel) {
        const response: DbResponse = {
          id: request.id,
          messageType: "db-response",
          success: false,
          error: errorMessage,
        };
        this.channel.postMessage(response);
      }

      throw new Error(errorMessage);
    }
  }

  /**
   * Execute raw SQL (no return value expected)
   */
  async exec(sql: string): Promise<void> {
    await this.sendRequest({ type: "exec", sql });
  }

  /**
   * Run a prepared statement (INSERT, UPDATE, DELETE)
   */
  async run(
    sql: string,
    ...params: unknown[]
  ): Promise<{ lastInsertRowid?: number; changes?: number }> {
    const result = await this.sendRequest({
      type: "prepare-run",
      sql,
      params,
    });
    return result as { lastInsertRowid?: number; changes?: number };
  }

  /**
   * Get all rows from a query
   */
  async all<T = Record<string, unknown>>(
    sql: string,
    ...params: unknown[]
  ): Promise<T[]> {
    const result = await this.sendRequest({
      type: "prepare-all",
      sql,
      params,
    });
    return result as T[];
  }

  /**
   * Get a single row from a query
   */
  async get<T = Record<string, unknown>>(
    sql: string,
    ...params: unknown[]
  ): Promise<T | null> {
    const result = await this.sendRequest({
      type: "prepare-get",
      sql,
      params,
    });
    return (result as T) || null;
  }

  /**
   * Execute multiple statements in a transaction
   */
  async transaction(
    statements: { sql: string; params?: unknown[] }[],
  ): Promise<void> {
    await this.sendRequest({ type: "transaction", statements });
  }

  /**
   * Close the connection
   */
  async close(): Promise<void> {
    if (this.leaderAnnouncementInterval) {
      clearInterval(this.leaderAnnouncementInterval);
      this.leaderAnnouncementInterval = null;
    }

    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }

    if (this.db && this.isLeader) {
      await this.db.close();
      this.db = null;
    }

    this.isReady = false;
    this.initPromise = null;
  }
}

// Export singleton instance
export const sharedDbClient = new SharedDbClient();
