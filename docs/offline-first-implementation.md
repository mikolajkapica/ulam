# Offline-First Implementation (Prototype)

## Goal

Enable local-first behavior for the `/app` experience:

- App should keep working offline for collections, sheets, problems, drawings, and settings.
- Local edits should be queued and synced when connectivity returns.
- Deep links should keep booting offline after at least one online install/build load.
- Keep implementation simple for prototype phase (no feature flags, no rollout scaffolding).

## Current Architecture

### 1) Client-rendered app shell for `/app`

- `src/routes/app/+layout.ts` sets `ssr = false`.
- `/app` routes run as client-rendered SPA surfaces and resolve data from local storage first.
- Server redirect guard for `/app` was removed so offline recovery can happen client-side.

### 2) Service worker + app shell caching

- `src/routes/+layout.svelte` registers `/service-worker.js`.
- `svelte.config.js` keeps `kit.serviceWorker.register = false` so registration is controlled manually.
- `src/service-worker.ts`:
  - Pre-caches `build` assets, `files`, and navigation shells (`/`, `/app`, `/auth`) on install.
  - Uses cache versioning keyed by `$service-worker` `version`.
  - Navigation requests: network-first, then cache fallback (`exact -> /app|/auth|/`).
  - Same-origin subresources: cache-first.
  - Ignores search params for immutable asset classes (script/style/worker/font/image and `__data.json`).
  - Provides synthetic fallback JSON for `/app/**/__data.json` so deep offline reloads can bootstrap without route warmup.

### 3) Local data store (Dexie)

- `src/lib/features/sync/client/db.ts`
- IndexedDB DB: `ulam-offline`.
- Tables:
  - `collections`
  - `sheets`
  - `problems`
  - `uploads` (metadata only)
  - `userSettings`
  - `outbox`
  - `syncState`

### 4) Sync protocol

- Transport endpoints in `src/lib/features/sync/api.remote.ts`:
  - `getSyncSnapshot`
  - `applySyncMutations`
- Snapshot/mutation model in `src/lib/features/sync/types.ts`.
- Server sync service in `src/lib/features/sync/server/service.ts`:
  - Returns full user snapshot.
  - Applies mutations by type.
  - Deduplicates with `(userId, deviceId, mutationId)` via `appliedMutations`.
- Client sync runner in `src/lib/features/sync/client/runner.ts`:
  - `startSync(userId)` remembers user and starts loop.
  - Triggers on interval (30s), `online`, and `visibilitychange`.
  - Sync order: flush outbox -> pull snapshot.
  - Exponential backoff on failures.
  - Updates `syncState` store (`offline|idle|syncing|error`).

### 5) Local-first repository layer

- `src/lib/features/sync/client/repository.ts`
- Responsibilities:
  - Full snapshot replacement into local DB.
  - Local query helpers for route UIs.
  - Local mutation helpers that:
    - update IndexedDB immediately;
    - enqueue mutation in outbox;
    - notify UI (`localChangeTick`).
- Route UIs subscribe to local changes and re-read from local DB.

## Route/Data Behavior

### App-level boot

- `src/routes/app/+layout.svelte`
  - Starts sync from remembered user id.
  - If online, tries `authClient.getSession()` and refreshes remembered profile/id.
  - Shows sync badge (`Offline`, `Syncing`, `Sync error`, `Pending`, `Synced`).

### Local reads in route pages

- `src/routes/app/[...collectionPath]/+page.svelte` uses `getCollectionWorkspaceLocal`.
- `src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte` uses `getSheetLayoutLocal`.
- `src/routes/app/[...collectionPath]/s-[sheetSlug]/+page.svelte` uses `getSheetPageLocal`.
- `src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte` uses `getProblemPageLocal`.
- Pages attempt a `syncNow()` retry if local data is missing and app is online.
- "Not available offline yet" messages are delayed with timers to avoid false flicker.
- Local route lookup guards are in place in key pages to avoid stale async result overwrite during fast navigation.

## Offline UX/Feature Decisions

### Supported offline

- Browsing cached collections/sheets/problems/settings.
- Editing:
  - collection create/update/delete;
  - sheet update/delete/move;
  - problem solution/drawing/input mode/board height;
  - user settings.
- All above queue to outbox and sync later.

### Intentionally online-only (prototype choice)

- New uploads.
- Answer checking.
- Retry problem solving.
- Stripe subscription actions.

## Auth, User, and Billing Caching

### Remembered user

- `src/lib/features/sync/client/session.ts`
  - `ulam:last-user-id`
  - `ulam:last-user-profile`
- Used to recover offline identity and show user menu info without active session fetch.

### User menu offline behavior

- `src/routes/app/[...collectionPath]/components/user-menu.svelte`
  - Reads remembered profile immediately if live `user` prop is empty.
  - Skips `authClient.getSession()` when offline.
  - Caches billing summary locally (`ulam:last-billing-summary`).
  - Uses cached/default billing summary when offline.
  - Blocks subscription redirect action offline with toast.
  - Clears remembered user/profile/billing on sign out.

### Auth page cleanup

- `src/routes/auth/+page.svelte` clears remembered user id/profile on sign-out.

## Drag-and-drop Safety Fix

- `src/lib/components/drop-zone.svelte` always `preventDefault()` for file drag/drop events before disabled checks.
- Prevents native browser file-open navigation when uploads are disabled (important in offline mode).

## Why this design

- Keeps your current stack and code ownership.
- Avoids introducing external sync infrastructure during prototype.
- Maintains Cloudflare deployment simplicity.
- Gives deterministic local-first behavior with explicit sync mechanics.

## Known Constraints

- This is snapshot + mutation queue sync, not CRDT merge.
- Conflict handling is mutation-order + server validation (last accepted write semantics at app layer).
- First-time offline access still requires at least one online snapshot load for that user/device.
- Asset availability depends on service worker lifecycle; testing should be done on production build/preview.

## Practical testing notes

- For reliable offline behavior checks:
  - `bun run build`
  - `bun run preview`
- `bun dev` can behave differently because of dev server/HMR runtime characteristics.
