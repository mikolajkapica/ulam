# Replicache Migration Strategy - 03/02/2026 02:36:21

## Scouting Report: src-lib-domain-ts.md
1. **Data models currently being synced**
- `domain.ts` has no sync models; it only exports enums/helpers ([domain.ts](C:/Users/mkapica/Desktop/ulam/src/lib/domain.ts:1)).
- Sync snapshot/domain models are defined in [types.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:14):
- `SyncSnapshotCollection` ([types.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:14))
- `SyncSnapshotSheet` ([types.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:23))
- `SyncSnapshotProblem` ([types.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:34))
- `SyncSnapshotUpload` ([types.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:52))
- `SyncSnapshotUserSettings` ([types.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:61))
- `SyncSnapshot` aggregates `collections/sheets/problems/uploads/userSettings` ([types.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:67)).
- Local sync engine tables mirror these plus metadata (`outbox`, `syncState`) in Dexie ([db.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/db.ts:33)).

2. **Every Mutation / Action**
- Mutation types (schema):  
`collection.create`, `collection.update`, `collection.delete`, `sheet.create`, `sheet.update`, `sheet.delete`, `problem.updateUserSolution`, `problem.updateUserDrawing`, `problem.updateInputMode`, `problem.updateDrawingBoardHeight`, `settings.update` ([types.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:78)).
- Client local write actions:
`createCollectionLocal`, `updateCollectionLocal`, `deleteCollectionLocal`, `updateSheetLocal`, `deleteSheetLocal`, `updateProblemUserSolutionLocal`, `updateProblemUserDrawingLocal`, `updateProblemInputModeLocal`, `updateProblemDrawingBoardHeightLocal`, `updateUserSettingsLocal`, `replaceSnapshotForUser` ([repository.write.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.write.ts:43)).
- Transport actions:
`getSyncSnapshot` + `applySyncMutations` ([api.remote.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/api.remote.ts:10)).
- Server apply switch for all mutation types: [service.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts:117).

3. **How UI subscribes/reacts to changes**
- No `api.post` and no DB live subscription API found in `domain.ts`; sync APIs are `query/command` ([api.remote.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/api.remote.ts:10)).
- UI reacts via Svelte rune state:
`syncState` and `localChangeTick` ([state.svelte.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/state.svelte.ts:10)).
- Local mutations trigger `notifyLocalChange()` after write/outbox update ([mutate-local-then-sync.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/mutate-local-then-sync.ts:17)).
- Pull snapshot also triggers `notifyLocalChange()` ([runner.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/runner.ts:264)).
- Route pages subscribe by reading `localChangeTick.value` inside `$effect` and reloading local data (examples: [app/[...collectionPath]/+page.svelte](C:/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:221), [app/settings/+page.svelte](C:/Users/mkapica/Desktop/ulam/src/routes/app/settings/+page.svelte:50)).
- Additional refresh is polling/interval + online/visibility events (`usePollingRefresh`, `setInterval`, `online`, `visibilitychange`) ([polling.svelte.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/polling.svelte.ts:3), [runner.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/runner.ts:381)).

4. **Concise Replicache Migration Target list (for `src/lib/features/sync`)**
- Replace `outbox` + `SyncMutationEnvelope` queue with Replicache mutators (`rep.mutate.*`) and lastMutationID tracking.
- Replace `applySyncMutations` / `getSyncSnapshot` with Replicache `push` / `pull` endpoints.
- Replace manual idempotency table `applied_mutations` with Replicache server mutation bookkeeping model.
- Replace `localChangeTick` + manual `$effect` refresh with Replicache subscriptions (`rep.subscribe`) per view query.
- Replace interval/poll-based freshness (`usePollingRefresh`, `syncNow` timer loop) with subscription-driven reactivity; keep optional background `pull` as fallback.
- Keep existing model boundaries (`collections`, `sheets`, `problems`, `uploads`, `userSettings`) as the initial Replicache keyspace.


---

## Scouting Report: src-lib-features-billing.md
**Pattern scan (billing folder)**
- `hooks`: none found in `src/lib/features/billing`.
- `api.post`: none found in `src/lib/features/billing`.
- `db.update`: present in [`subscription-repository.ts:115`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/subscription-repository.ts:115).
- Manual versioning: no explicit version counter; only `createdAt`/`updatedAt` timestamps (for example [`subscription-repository.ts:108`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/subscription-repository.ts:108)).

**1. Data models currently being synced**
- Persistent synced model: `subscription` table (`id`, `userId`, `stripeCustomerId`, `stripeSubscriptionId`, `stripePriceId`, `status`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `createdAt`, `updatedAt`) in [`auth.ts:15`](C:/Users/mkapica/Desktop/ulam/src/lib/server/db/schema/auth.ts:15).
- Upstream source feeding that model: Stripe `Checkout.Session` / `Subscription` events mapped in [`webhook.ts:48`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts:48) and handled in [`webhook.ts:71`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts:71).
- UI-facing derived read model: `BillingSummary` (`status`, `currentPeriodEnd`, `isActiveSubscription`) from [`service.ts:69`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts:69) and used in [`user-menu.svelte:31`](C:/Users/mkapica/Desktop/ulam/src/routes/app/%5B...collectionPath%5D/components/user-menu.svelte:31).

**2. Every Mutation/Action**
- `createStripeCheckoutSession` command in [`api.remote.ts:31`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/api.remote.ts:31) -> calls service action [`service.ts:82`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts:82) -> writes `pending_checkout` via `upsertSubscription` at [`service.ts:129`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts:129).
- `createStripePortalSession` command in [`api.remote.ts:35`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/api.remote.ts:35) -> service action [`service.ts:142`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts:142) (no DB mutation here).
- `upsertSubscription` write primitive in [`subscription-repository.ts:85`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/subscription-repository.ts:85) performs insert/update.
- `processWebhookEvent` action in [`webhook.ts:71`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts:71) handles:
  - `checkout.session.completed`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  All funnel into `upsertSubscription`.

**3. How UI subscribes to changes**
- There is no real-time subscription hook for billing changes (no Replicache/live query/WebSocket pattern in billing files).
- UI fetches on demand when menu opens: `onOpenChange -> loadBillingSummary -> getBillingSummary()` in [`user-menu.svelte:154`](C:/Users/mkapica/Desktop/ulam/src/routes/app/%5B...collectionPath%5D/components/user-menu.svelte:154) and [`user-menu.svelte:189`](C:/Users/mkapica/Desktop/ulam/src/routes/app/%5B...collectionPath%5D/components/user-menu.svelte:189).
- UI keeps a single-flight promise (`billingSummaryPromise`) and localStorage fallback cache (`LAST_BILLING_SUMMARY_KEY`) in [`user-menu.svelte:63`](C:/Users/mkapica/Desktop/ulam/src/routes/app/%5B...collectionPath%5D/components/user-menu.svelte:63) and [`user-menu.svelte:32`](C:/Users/mkapica/Desktop/ulam/src/routes/app/%5B...collectionPath%5D/components/user-menu.svelte:32).

**4. Replicache Migration Target list (for this folder)**
- Target entity: `billing/subscription` (key by `userId`, payload mirrors `subscription` table + derived flags).
- Target write paths to migrate: `upsertSubscription` calls from checkout flow and Stripe webhook flow.
- Keep as RPC/side-effect actions: `createStripeCheckoutSession` and `createStripePortalSession` (they create external Stripe sessions/URLs), but follow with Replicache invalidation/poke.
- Replace UI pull-on-open + localStorage cache with Replicache subscription reads for billing status.
- Add explicit sync version field (monotonic `version`/`lastMutationId`-compatible metadata), since current implementation only has timestamps.


---

## Scouting Report: src-lib-features-collections.md
1. Data models currently being synced (from `features/collections` scope):
- `collections` is the primary synced model (`insert`, `update`, `delete`) in [service.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L55).
- `sheets` is a dependent model touched during collection subtree delete in [service.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L231).
- Sheet dependency records are also cleaned up via `deleteSheetDependenciesForUser(...)` in [service.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L242).

2. Mutations / Actions found:
- `createCollectionForUser` in [service.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L55)
- `updateCollectionForUser` in [service.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L104)
- `deleteCollectionForUser` in [service.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L202)
- Supporting read/actions:
  - `getCollectionByIdForUser` ([service.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L18))
  - `getCollectionByPathForUser` ([service.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L32))
  - Path transform helpers in [path.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/collections/shared/path.ts#L3)
- Sync mutation names mapped to these actions (outside this folder): `collection.create`, `collection.update`, `collection.delete` in [sync/server/service.ts](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts#L129).

3. UI subscription behavior for these changes:
- Inside `src/lib/features/collections`, there is no UI subscription layer (no hooks, no `api.post`, no `subscribe`, no manual version fields).
- This folder is server/service + shared path logic only; UI reactivity/subscription happens outside this folder through the sync/offline-db layer.

4. Replicache Migration Target (concise, for this folder):
- Mutators to create:
  - `collection.create`
  - `collection.update`
  - `collection.delete`
- Preserve invariants currently enforced here:
  - Parent collection must exist for non-root creates.
  - Per-user unique `path` conflict handling.
  - Root collection cannot be renamed/deleted.
  - Rename must rewrite descendant paths (`replacePathPrefix`).
  - Delete must cascade: dependencies -> sheets -> collections.
- Data shape to replicate for `collections`: `id`, `userId`, `name`, `path`, `colorHue`, `createdAt`.
- No per-record manual versioning logic exists in this folder today (only timestamp/useful metadata like `createdAt`).


---

## Scouting Report: src-lib-features-problems.md
Scanned `.\src\lib\features\problems` only (6 TS files).  
Pattern result: no `api.post`, no UI hook/subscription code, no explicit version/revision fields in this folder.

1. Data models currently being synced
- `schema.problems`  
  Writes at [service.ts#L19](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L19), [service.ts#L129](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L129), [processing.ts#L170](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L170), [processing.ts#L394](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L394).  
  Fields touched include `userSolution`, `userDrawing`, `lastInputMode`, `drawingBoardHeight`, `state`, `errorMessage`, `agentSolution`, `hintSteps`, `sourceUploadId`.
- `schema.uploads`  
  Writes at [service.ts#L95](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L95), [processing.ts#L102](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L102).  
  Fields touched include `retryCount`, `createdAt`, file metadata.
- `schema.sheets`  
  Writes at [service.ts#L116](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L116), [processing.ts#L84](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L84).  
  Fields touched include `state`, `errorMessage`.
- R2 object storage (`uploads.put`) is also part of the flow at [service.ts#L82](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L82) but is not DB-synced via hooks in this folder.

2. Every Mutation/Action in this folder
- Command actions (remote entrypoints): `extractProblems`, `checkAnswer`, `retryUploadExtraction` at [api.remote.ts#L17](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts#L17), [api.remote.ts#L53](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts#L53), [api.remote.ts#L81](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts#L81).
- User-facing mutation functions: `updateProblemUserSolutionForUser`, `updateProblemUserDrawingForUser`, `updateProblemInputModeForUser`, `updateProblemDrawingBoardHeightForUser`, `extractProblemsForUser`, `retryUploadExtractionForUser` at [service.ts#L129](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L129), [service.ts#L141](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L141), [service.ts#L153](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L153), [service.ts#L165](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L165), [service.ts#L182](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L182), [service.ts#L236](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L236).
- Background/state-machine actions: `processSheetExtraction`, `processSingleUploadExtraction`, `insertExtractedProblems`, `processProblemSolving`, `markProblemFailed`, `setUploadRetryCount`, `setSheetState` at [processing.ts#L343](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L343), [processing.ts#L261](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L261), [processing.ts#L170](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L170), [processing.ts#L394](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L394), [processing.ts#L54](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L54), [processing.ts#L102](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L102), [processing.ts#L84](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L84).
- Non-persistent action: `checkAnswerForUser` (LLM evaluation, no DB write) at [service.ts#L265](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L265).

3. How UI subscribes to these changes
- No UI subscription mechanism is implemented in this folder.
- No `.svelte` files, no `subscribe`/hook/live-query pattern, no `api.post` calls in this path.
- This folder is server command + DB mutation logic; UI observation of changes is handled outside this folder (or via re-fetch/reload behavior not defined here).

4. Replicache Migration Target (for this folder)
- Replicate records for `problems`, `uploads`, `sheets` keyed by `userId` + entity ID.
- Convert user-originated writes into mutators:
  - `updateProblemUserSolutionForUser`
  - `updateProblemUserDrawingForUser`
  - `updateProblemInputModeForUser`
  - `updateProblemDrawingBoardHeightForUser`
  - `extractProblemsForUser` (enqueue upload + set sheet processing)
  - `retryUploadExtractionForUser`
- Keep server-only jobs (`processSheetExtraction`, `processProblemSolving`) as backend processors that emit canonical row updates.
- Pull/subscription shape should include state-machine fields now used for progress/error UI: `state`, `errorMessage`, `retryCount`, plus problem solution fields.
- Add explicit replication metadata (`updatedAt`/`version`) during migration; none exists in this folder today.


---

## Scouting Report: src-lib-features-settings.md
1. **Data models currently being synced (in this folder)**
- `userSettings` only, via DB upsert in [`service.ts:30`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L30 ).
- Fields visible here: `userId`, `defaultInputMode`, `defaultHighlighting` from [`types.ts:6`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/types.ts#L6 ) and defaults in [`defaults.ts:6`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/shared/defaults.ts#L6 ).

2. **Every Mutation/Action found**
- `updateUserSettingsByUserId(userId, input)` (write/upsert) in [`service.ts:20`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L20 ).
- `buildSettingsPatch(input)` (partial-update helper) in [`service.ts:6`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L6 ).
- Read actions (not mutations): `getUserSettingsByUserId` [`service.ts:39`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L39 ), `getOrDefaultUserSettingsByUserId` [`service.ts:49`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L49 ).

3. **How UI subscribes to these changes (in this folder)**
- No UI subscription code exists here.
- No hooks/stores/listeners (`subscribe`, Svelte stores, `api.post`, client sync hooks) were found in `src/lib/features/settings`.

4. **Concise Replicache Migration Target (for this folder)**
- Target record: `userSettings/{userId}`.
- Mutator target: `updateUserSettings` with partial patch semantics (current `buildSettingsPatch` behavior).
- Subscription target: replace server read call usage with `rep.query`/subscription for `userSettings/{userId}`.
- Defaulting target: keep fallback behavior from `getDefaultUserSettings` when no record exists.
- Conflict target: replace DB `onConflictDoUpdate` with Replicache server-side mutator apply logic (equivalent upsert semantics).
- Versioning target: no manual versioning found here; Replicache metadata/versioning would be net-new.


---

## Scouting Report: src-lib-features-sheets.md
Scan results for `.\src\lib\features\sheets` (4 files): this folder uses command-style RPC + direct Drizzle writes; no `api.post`, no UI hook-based subscriptions, and no per-record manual version field.

1. **Data models currently being synced/touched**
- `sheets` (primary model): insert/update/delete in [service.ts#L90](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L90), [service.ts#L181](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L181), [service.ts#L240](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L240), [service.ts#L254](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L254)
- `problems` (dependent model): cascade delete by sheet in [dependencies.ts#L4](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/dependencies.ts#L4)
- `uploads` (dependent model): cascade delete by sheet in [dependencies.ts#L4](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/dependencies.ts#L4)
- `collections` (ownership/validation read model): checked before sheet create/update in [service.ts#L32](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L32)

2. **Every Mutation/Action in this folder**
- Client action: `handleUpload` in [handle-upload.ts#L15](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/client/handle-upload.ts#L15)
- Remote commands (mutation entrypoints):
- `createSheet` in [api.remote.ts#L30](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts#L30)
- `updateSheetState` in [api.remote.ts#L50](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts#L50)
- `uploadSheet` in [api.remote.ts#L66](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts#L66)
- Server-side write actions:
- `createSheetForUser` [service.ts#L90](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L90)
- `createSheetAndExtractProblemsForUser` [service.ts#L127](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L127)
- `updateSheetForUser` [service.ts#L181](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L181)
- `deleteSheetForUser` [service.ts#L240](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L240)
- `updateSheetStateForUser` [service.ts#L254](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L254)
- `deleteSheetDependenciesForUser` [dependencies.ts#L4](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/dependencies.ts#L4)

3. **How UI subscribes to changes**
- No subscription mechanism exists in this folder (`subscribe`, reactive query hooks, live query, polling hooks not present).
- UI path here is write-only: [handle-upload.ts#L15](C:/Users/mkapica/Desktop/ulam/src/lib/features/sheets/client/handle-upload.ts#L15) calls `uploadSheet` and only shows toast on failure.
- So read/subscription behavior is handled outside this folder (likely global sync/load layer), not in `features/sheets`.

4. **Replicache Migration Target (specific to this folder)**
- Map these to mutators: `sheet.create`, `sheet.update`, `sheet.delete`, `sheet.updateState`, and a high-level `sheet.upload` orchestration path.
- Move `createSheet/updateSheetState/uploadSheet` command calls to Replicache push mutators (or temporary wrappers).
- Pull shape for this folder should include `sheets` plus dependent invalidation/tombstones for `problems` and `uploads` on sheet delete.
- Preserve server invariants in mutator apply logic: ownership checks, unique-name conflict checks, cascade deletes.
- Add explicit versioning metadata for sheet rows (currently only `createdAt`; no row version in this folder).


---

## Scouting Report: src-lib-features-sync.md
1. Data models currently being synced (`src/lib/features/sync`)
- `SyncSnapshotCollection`, `SyncSnapshotSheet`, `SyncSnapshotProblem`, `SyncSnapshotUpload`, `SyncSnapshotUserSettings`, wrapped in `SyncSnapshot` ([types.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:14), [types.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:67)).
- Sync protocol envelope/result: `SyncMutationEnvelope`, `SyncMutationResult` ([types.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:164), [types.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:173)).
- Client sync metadata tables (engine internals): `outbox` (`OutboxEntry`), `syncState` (`lastPulledAt`) ([db.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/db.ts:17), [db.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/db.ts:29)).
- Server dedupe metadata: `appliedMutations` table usage ([service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts:39)).

2. Every Mutation / Action
- Wire mutation types (11): `collection.create`, `collection.update`, `collection.delete`, `sheet.create`, `sheet.update`, `sheet.delete`, `problem.updateUserSolution`, `problem.updateUserDrawing`, `problem.updateInputMode`, `problem.updateDrawingBoardHeight`, `settings.update` ([types.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:76)).
- Client write actions that enqueue mutations: `createCollectionLocal`, `updateCollectionLocal`, `deleteCollectionLocal`, `updateSheetLocal`, `deleteSheetLocal`, `updateProblemUserSolutionLocal`, `updateProblemUserDrawingLocal`, `updateProblemInputModeLocal`, `updateProblemDrawingBoardHeightLocal`, `updateUserSettingsLocal` ([repository.write.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.write.ts:81)).
- Snapshot/action helpers: `replaceSnapshotForUser`, `mutateLocalThenSync`, `loadWithSyncFallback` ([repository.write.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.write.ts:43), [mutate-local-then-sync.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/mutate-local-then-sync.ts:7), [load-with-sync-fallback.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/load-with-sync-fallback.ts:1)).
- Outbox engine actions: `enqueueMutation`, `getOutboxBatch`, `removeOutboxEntries`, `markOutboxError`, `clearOutboxError` ([repository.outbox.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.outbox.ts:10)).
- Server sync actions: `getSyncSnapshotForUser`, `applySyncMutationsForUser`, internal `applyMutation` switch ([service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts:86), [service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts:259), [service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts:122)).
- Transport is `query`/`command` RPC style, not `api.post` ([api.remote.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/api.remote.ts:10), [api.remote.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/api.remote.ts:16)).

3. How UI subscribes to changes
- Reactive sync state via Svelte runes: `syncState` and `localChangeTick` are `$state`; UI reacts when these mutate ([state.svelte.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/state.svelte.ts:10), [state.svelte.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/state.svelte.ts:17)).
- Manual invalidation pattern: mutations call `notifyLocalChange()` after local writes (`localChangeTick.value += 1`) ([mutate-local-then-sync.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/mutate-local-then-sync.ts:18), [state.svelte.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/state.svelte.ts:19)).
- Session subscription: `rememberedUserId` is `$state` plus cross-tab `storage` listener ([session.svelte.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/session.svelte.ts:21), [session.svelte.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/session.svelte.ts:26)).
- Polling hook subscription: `usePollingRefresh` uses `$effect` + visibility events to schedule refreshes ([polling.svelte.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/polling.svelte.ts:3), [polling.svelte.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/polling.svelte.ts:102)).
- In UI routes, these are consumed with `$derived` + `_tick = localChangeTick.value` refresh triggers ([+page.svelte](/C:/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:69), [+page.svelte](/C:/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:177), [+page.svelte](/C:/Users/mkapica/Desktop/ulam/src/routes/app/settings/+page.svelte:50)).

4. Replicache Migration Target list (for this folder)
- Replace Dexie local DB/outbox/sync state with Replicache local store + subscriptions ([db.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/db.ts:44), [repository.outbox.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.outbox.ts:10)).
- Convert each mutation type to Replicache mutators (same 11 operation names) ([types.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts:76), [repository.write.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.write.ts:81)).
- Replace manual `enqueueMutation`/retry/error handling with Replicache push pipeline ([repository.outbox.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.outbox.ts:10)).
- Replace snapshot pull + apply-mutations RPC with Replicache `pull`/`push` endpoints ([api.remote.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/api.remote.ts:10), [service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts:259)).
- Remove custom dedupe (`appliedMutations`, `mutationId` duplicate checks) in favor of Replicache mutationID/client tracking ([service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts:30)).
- Replace `localChangeTick`/manual refresh triggers with Replicache `subscribe`-driven reads ([state.svelte.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/state.svelte.ts:17), [repository.read.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.read.ts:35)).
- Keep domain read helpers/selectors/path logic largely reusable (`repository.read.ts`, `repository.helpers.ts`, `repository.selectors.ts`) while changing backing query source.
- Clean up stale export: `client/index.ts` exports `runner` but no `runner.ts` exists in this folder ([index.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/index.ts:3)).


---

## Scouting Report: src-lib-utils.md
1. **Data models currently being synced (in `src/lib/utils`)**
- None explicitly defined in this folder.
- `runRemoteAction<T>` is generic/model-agnostic and accepts an injected `action` callback, so model identity is outside this folder ([remote-action.ts:25](C:/Users/mkapica/Desktop/ulam/src/lib/utils/remote-action.ts:25)).

2. **Mutations / Actions found**
- `runRemoteAction` (wrapper action): executes async `action`, handles toast/error, and optionally calls `refresh` ([remote-action.ts:25](C:/Users/mkapica/Desktop/ulam/src/lib/utils/remote-action.ts:25)).
- `action` callback (injected): the actual mutation/action implementation is passed in from callers ([remote-action.ts:32](C:/Users/mkapica/Desktop/ulam/src/lib/utils/remote-action.ts:32)).
- No concrete named mutations like `createTask` / `updateProfile` are declared in this folder.

3. **How UI subscribes to changes**
- In this folder, subscription is only exposed via re-export: `usePollingRefresh` ([polling.svelte.ts:1](C:/Users/mkapica/Desktop/ulam/src/lib/utils/polling.svelte.ts:1)).
- Actual behavior (outside this folder) is polling-based, not push/subscription-based: `$effect`-driven reconcile + `setTimeout` loop + `visibilitychange` listener ([features/sync/client/polling.svelte.ts:3](C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/polling.svelte.ts:3)).

4. **Concise Replicache Migration Target list (for this folder)**
- Replace `usePollingRefresh` export with Replicache subscription/query helper export.
- Replace `runRemoteAction`ÔÇÖs `action + refresh` pattern with Replicache mutator invocation (`rep.mutate.*`) and remove manual refresh coupling.
- Keep toast/error UX, but source completion from mutator/query outcomes instead of polling refresh.
- Update barrel exports (`client.ts`, `index.ts`) to expose Replicache-first utilities only ([client.ts:1](C:/Users/mkapica/Desktop/ulam/src/lib/utils/client.ts:1)).


---


