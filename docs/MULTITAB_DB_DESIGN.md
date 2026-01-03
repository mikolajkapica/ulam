# Multi-Tab Database Access Design

## Overview

The Ulam project uses a Turso WASM database backed by the browser's Origin Private File System (OPFS). Due to OPFS limitations, only one tab can hold an exclusive sync access handle to the database file at a time. This document describes our approach to safely and reliably share database access across multiple browser tabs.

## Problem Statement

### The OPFS Limitation

The browser's File System Access API enforces strict exclusivity for sync access handles:

> **Only one open `SyncAccessHandle` (or writable stream) may exist at a time for a given file within the same origin.**

This is a fundamental browser security and consistency constraint, not a Turso limitation.

**Error Message When Violated:**

```
Failed to execute 'createSyncAccessHandle' on 'FileSystemFileHandle':
Access Handles cannot be created if there is another open Access Handle or
Writable stream associated with the same file.
```

### Initial Attempts & Their Limitations

We explored three approaches before settling on the current BroadcastChannel-based leader election model:

1. **SharedWorker** ❌
   - Theoretically elegant: a single worker would hold the DB handle
   - Problem: Vite bundling + module resolution issues with Turso WASM imports in workers
   - Abandoned due to tooling complexity

2. **Service Worker** ⚠️
   - Could work but adds significant complexity
   - Service Workers are meant for network interception, not DOM-less logic
   - Would require persistent worker lifecycle management

3. **Web Locks API** ⚠️
   - Could coordinate exclusive access
   - Still requires one tab to actually hold the handle
   - Adds extra coordination layer on top of the BroadcastChannel approach

## Solution: Leader-Follower Architecture

We implemented a pragmatic, proven pattern using **BroadcastChannel** for inter-tab communication:

```
┌─────────────────┐                    ┌─────────────────┐
│   TAB 1         │                    │   TAB 2         │
│  (LEADER)       │                    │  (FOLLOWER)     │
│                 │                    │                 │
│ ┌─────────────┐ │                    │ ┌─────────────┐ │
│ │   Turso     │ │                    │ │   Turso     │ │
│ │   WASM DB   │ │                    │ │   (stub)    │ │
│ │ + OPFS      │ │                    │ │             │ │
│ │ handle      │ │                    │ │             │ │
│ └─────────────┘ │                    │ └─────────────┘ │
└────────┬────────┘                    └────────┬────────┘
         │                                       │
         └───────────────────────────────────────┘
                  BroadcastChannel
                (db-request/response)
```

### Key Design Principles

1. **Exactly One Leader**
   - One tab successfully initializes the Turso WASM database
   - That tab holds the exclusive OPFS sync access handle
   - Becomes the **leader**

2. **Followers Forward Requests**
   - All other tabs become **followers**
   - They do NOT attempt to initialize the database
   - They forward all DB requests to the leader via BroadcastChannel
   - They receive responses and resolve promises

3. **Graceful Degradation**
   - If no leader exists and all tabs fail to become leader, initialization fails gracefully
   - Each tab has independent initialization state (not global)
   - Race conditions are handled via explicit timing and retries

4. **No Repeated OPFS Errors**
   - Followers never attempt to create OPFS handles
   - Followers detect the leader and route requests
   - Eliminates cascading error messages

## Implementation Details

### File Structure

**Primary Implementation:** `src/lib/db/shared-db-client.ts`

- `SharedDbClient` class: Singleton managing multi-tab coordination
- BroadcastChannel communication protocol
- Leader election state machine
- Request/response forwarding for followers

**Usage:** `src/lib/local-db.ts`

- `LocalDB` class wraps `SharedDbClient`
- Provides typed database API (sheets, problems, transactions)
- Independent initialization state per tab

### Initialization Sequence

```
1. All tabs start simultaneously
   ├─ Create BroadcastChannel("turso-db-channel")
   └─ Set up message handler (FIRST, before anything else)

2. Ping for existing leader (500ms timeout)
   ├─ Send "leader-ping" message
   ├─ Wait for "leader-pong" or "leader-ready" response
   └─ If found → become follower, skip to step 4

3. Attempt to become leader (if no leader found)
   ├─ Try: connect("file:ulam.db")
   ├─ Try: create tables if needed
   ├─ Success → set isLeader=true, leaderElected=true
   ├─ Announce "leader-ready" to all tabs
   ├─ Start periodic re-announcement (every 2 seconds)
   └─ If OPFS error → fall through to step 5

4. Tab is ready as follower or leader
   └─ isReady = true, initialization complete

5. If leader election failed, retry wait (if not already leader)
   ├─ Ping for leader again (500ms timeout)
   ├─ If found → become follower, go to step 4
   └─ If not found → wait for "leader-ready" (10s timeout)
       └─ If received → go to step 4
       └─ If timeout → throw error
```

### Message Protocol

All messages are exchanged via `BroadcastChannel` with explicit `messageType` field:

#### Leader Election Messages

**`leader-ping`** (Follower → Broadcast)

```typescript
{
  messageType: "leader-ping",
  requesterId: string  // UUID of requesting tab
}
```

**`leader-pong`** (Leader → Follower)

```typescript
{
  messageType: "leader-pong",
  requesterId: string  // Echo requesterId to match response
}
```

**`leader-ready`** (Leader → All)

```typescript
{
  messageType: "leader-ready";
}
```

#### Database Request/Response Messages

**`db-request`** (Follower → Leader)

```typescript
{
  id: number,                    // Unique request ID
  messageType: "db-request",
  type: "exec" | "prepare-run" | "prepare-all" | "prepare-get" | "transaction",
  sql?: string,
  params?: unknown[],
  statements?: Array<{sql: string, params?: unknown[]}>
}
```

**`db-response`** (Leader → Follower)

```typescript
{
  id: number,                    // Echoes request.id
  messageType: "db-response",
  success: boolean,
  result?: unknown,
  error?: string
}
```

### State Management

Each tab maintains independent state:

```typescript
private db: Database | null = null              // Turso WASM DB instance (leader only)
private channel: BroadcastChannel | null = null // Broadcast channel (all tabs)
private requestId = 0                            // Counter for request IDs
private pendingRequests: Map<...> = new Map()    // Outstanding follower requests
private initPromise: Promise<void> | null = null // Singleton init promise
private isReady = false                          // Initialization complete
private isLeader = false                         // This tab is the leader
private leaderElected = false                    // A leader exists (not necessarily this tab)
private clientId = crypto.randomUUID()           // Unique ID for this tab instance
private leaderAnnouncementInterval: ... | null   // Leader re-announce interval
```

### Request Flow: Leader Handling

When the leader receives a `db-request`:

1. Parse the request
2. Execute against `this.db` based on request type:
   - `exec`: raw SQL execution
   - `prepare-run`: INSERT/UPDATE/DELETE with return metadata
   - `prepare-all`: SELECT returning multiple rows
   - `prepare-get`: SELECT returning single row
   - `transaction`: batch statements in transaction
3. Wrap result in `db-response` with `success: true` and result data
4. Broadcast response via BroadcastChannel
5. On error, broadcast `db-response` with `success: false` and error message

### Request Flow: Follower Handling

When a follower calls `sharedDbClient.run(sql, ...params)`:

1. Allocate unique request ID
2. Create `db-request` message
3. Send via BroadcastChannel
4. Wrap in Promise with 30-second timeout
5. Store Promise handler in `pendingRequests` map
6. Listen for matching `db-response`
7. On response, resolve or reject Promise
8. Clean up timeout and pending request entry

## Race Condition Solutions

### Issue 1: Announcement Before Listeners Ready

**Problem:** Tab 1 announces `leader-ready` before Tab 2's listener is set up.

**Solution:**

- Set up BroadcastChannel listener **immediately** in init, before any async work
- Leader re-announces every 2 seconds (not just once)
- Followers can actively ping to discover leader (don't just listen passively)

### Issue 2: Multiple Tabs Attempting Leader

**Problem:** Both Tab 1 and Tab 2 try to become leader, causing OPFS errors in both.

**Solution:**

- Use Promise.allSettled (not Promise.race) so rejection in one path doesn't kill the other
- Tab attempts leader election; if it fails, it checks the `leaderElected` flag
- Once `leaderElected = true` (from any source: own success or received announcement), stop trying
- Non-leaders never attempt to create OPFS handles

### Issue 3: Lost Responses

**Problem:** Follower sends request, leader sends response, but response is lost before follower receives it.

**Solution:**

- Each request has unique ID
- Follower stores `(requestId → {resolve, reject, timeout})` mapping
- 30-second timeout per request; if no response, reject with timeout error
- Queuemicrotask for safe Promise resolution from message handler

### Issue 4: Leader Crash or Tab Close

**Current Status:** Not yet implemented (see Future Work)

**Temporary Behavior:**

- If leader tab closes, followers receive no responses
- Follower requests timeout after 30 seconds
- All tabs show error state

## API Surface

### `SharedDbClient` (Internal)

```typescript
async init(): Promise<void>
async exec(sql: string): Promise<void>
async run(sql: string, ...params: unknown[]): Promise<{lastInsertRowid?: number, changes?: number}>
async all<T>(sql: string, ...params: unknown[]): Promise<T[]>
async get<T>(sql: string, ...params: unknown[]): Promise<T | null>
async transaction(statements: Array<{sql, params}>): Promise<void>
async close(): Promise<void>
```

### `LocalDB` (Public API)

```typescript
async init()
async insertSheet(sheet: Sheet): Promise<void>
async getSheets(): Promise<Sheet[]>
async getSheetById(sheetId: string): Promise<Sheet | null>
async insertProblems(problems: Partial<Problem>[]): Promise<void>
async updateProblemAgentSolutionAndHints(id, solution, hints): Promise<void>
async updateProblemUserSolution(id, solution): Promise<void>
async getProblemsBySheetId(sheetId: string): Promise<Problem[]>
```

## Testing Multi-Tab Behavior

### Manual Testing

1. Open the app in Tab 1
2. Verify logs show: `[SharedDbClient] Successfully became leader` and `Is leader: true`
3. Open the same app in Tab 2
4. Verify Tab 2 logs show: `[SharedDbClient] Found existing leader, becoming follower` and `Is leader: false`
5. Use the app normally in both tabs
6. Verify data is consistent (same sheets/problems shown in both tabs)
7. Create a new sheet in Tab 1, verify it appears in Tab 2 without refresh

### Expected Console Logs

**Tab 1 (Leader):**

```
[SharedDbClient] Starting initialization
[SharedDbClient] BroadcastChannel created
[SharedDbClient] Checking for existing leader...
[SharedDbClient] No existing leader found, attempting to become leader...
[SharedDbClient] Attempting to become leader...
[SharedDbClient] Successfully became leader
[SharedDbClient] Announced leader-ready to all tabs
[SharedDbClient] Ready. Is leader: true
```

**Tab 2 (Follower):**

```
[SharedDbClient] Starting initialization
[SharedDbClient] BroadcastChannel created
[SharedDbClient] Checking for existing leader...
[SharedDbClient] Found existing leader, becoming follower
[SharedDbClient] Ready. Is leader: false
```

## Known Limitations & Future Work

### Current Limitations

1. **No Leader Failover**
   - If leader tab closes, followers have no way to detect and elect a new leader
   - Followers will timeout on requests after 30 seconds
   - No graceful handoff or heartbeat mechanism

2. **No Read-Only Fallback**
   - If leader is unavailable, followers cannot read cached data
   - All operations must go through leader

3. **No Persistent State**
   - If all tabs close and reopen, a new leader election happens
   - No state is persisted to IndexedDB or similar

### Recommended Future Enhancements

1. **Leader Heartbeat & Takeover**
   - Leader sends periodic `leader-ping` responses or `leader-pong` messages
   - Followers track last heartbeat timestamp
   - If no heartbeat for N seconds, followers attempt leader election (coordinated)
   - Implement with `requestIdleCallback` or simple interval

2. **Graceful Leader Shutdown**
   - On leader tab unload, send `leader-shutdown` message
   - Followers immediately attempt to become leader (race)
   - Reduces dead time when leader intentionally closes

3. **Integration Tests**
   - Simulate multi-tab scenarios with workers or iframes
   - Test: leader crash and takeover
   - Test: concurrent requests from multiple followers
   - Test: request timeout behavior

4. **Documentation & Examples**
   - Add JSDoc comments to all message types and handlers
   - Create example component showing multi-tab usage
   - Add troubleshooting guide for common errors

5. **Metrics & Observability**
   - Track leader election duration
   - Track request/response latency
   - Track timeout rate
   - Log all state transitions

## References

### OPFS Specification

- [File System API Spec](https://fs.spec.whatwg.org/)
- [SyncAccessHandle](https://fs.spec.whatwg.org/#api-syncaccesshandle)

### BroadcastChannel API

- [MDN: BroadcastChannel](https://developer.mozilla.org/en-US/docs/Web/API/BroadcastChannel)
- [WHATWG Spec](https://html.spec.whatwg.org/multipage/web-messaging.html#broadcastchannel)

### Related Patterns

- [Leader Election Pattern](https://en.wikipedia.org/wiki/Leader_election)
- [Shared State in Multi-Process Systems](https://en.wikipedia.org/wiki/Shared_memory)

### Turso WASM Documentation

- [Turso WASM Getting Started](https://docs.turso.tech/sdk/ts/guides/wasm)
- [Browser Database API](https://docs.turso.tech/sdk/ts/guides/browser)
