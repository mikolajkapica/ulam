# Replicache Migration Strategy - 03/02/2026 02:19:18

## Scouting Report: src-lib-domain-ts.md
1. In [src/lib/domain.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/domain.ts), export typed `..._VALUES` arrays once (e.g., `SUBMISSION_MODE_VALUES`, `SHEET_STATE_VALUES`, `DEFAULT_INPUT_MODE_VALUES`, `DEFAULT_HIGHLIGHTING_MODE_VALUES`) so other files stop repeating `Object.values(...) as [T, ...T[]]`.
2. Add domain predicates in [src/lib/domain.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/domain.ts), especially `isProblemInFlight(state)` for `pending|processing|solving`, and reuse it in:
   [src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte)
   [src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte)
3. Move untyped-to-domain parsing helpers into domain (or `domain/parsers.ts`), e.g. `parseSubmissionMode(raw)`, and replace local normalization in:
   [src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/problem-submission/index.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/problem-submission/index.svelte)
4. Centralize Valibot picklist sources from domain values, so these files import shared constants instead of defining local schema value arrays:
   [src/lib/features/sync/types.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts)
   [src/lib/features/sheets/api.remote.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts)
   [src/lib/features/problems/api.remote.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts)
   [src/routes/app/settings/+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/settings/+page.svelte)
5. If this file keeps growing, split [src/lib/domain.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/domain.ts) by bounded context (`domain/problem.ts`, `domain/sheet.ts`, `domain/settings.ts`) and keep an index barrel for imports.

No `svelte-code-writer` skill was needed for this pass (analysis centered on TS domain modeling and cross-file duplication).


---

## Scouting Report: src-lib-features-auth.md
1. In [`server/initializer.ts:8`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:8), rename `createAuthInitializer` to `createAuth` and rename the file to `server/create-auth.ts` (or `server/auth.ts`) so the API reflects what it actually does (builds an auth instance, not an initializer object).

2. In [`server/initializer.ts:4`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:4), remove `getRequestEvent` from this module and pass `event` into `createAuth(event)`; use `event.url.origin` and `sveltekitCookies(() => event)` to make request dependency explicit and easier to test.

3. In [`server/initializer.ts:10`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:10), replace direct `env.*` access and `!` assertions with a local `getAuthEnv()`/`validateAuthEnv()` helper in `features/auth/server` that throws clear startup errors for missing `BETTER_AUTH_SECRET`, `GOOGLE_*`, and `GITHUB_*`.

4. In [`server/initializer.ts:15`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:15) and [`server/initializer.ts:28`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:28), remove provider duplication by deriving `trustedProviders` from the `socialProviders` keys (single source of truth for provider names).

5. In [`server/initializer.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts), split static auth config from request-time config: move static pieces (`socialProviders`, account-linking policy, db provider constant) into `server/config.ts`, and keep only request-bound values (`baseURL`, cookies plugin) in the factory.

6. In [`client.ts:3`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/client.ts:3), decide on one pattern: either keep this wrapper and centralize all client-side auth options here, or remove it and import `createAuthClient()` directly at call sites to eliminate a pass-through file.


---

## Scouting Report: src-lib-features-billing.md
1. Create a shared `subscription-repository` module inside billing and move all subscription DB access there. This removes duplicated query/update/insert + missing-table handling from [service.ts#L39](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts#L39) and [webhook.ts#L95](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts#L95), and lets both flows call the same primitives.

2. Centralize subscription status logic into one `subscription-status` module (typed union + predicates). Replace scattered string checks in [service.ts#L11](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts#L11), [service.ts#L33](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts#L33), [service.ts#L154](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts#L154), and [webhook.ts#L226](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts#L226).

3. Split `createStripeCheckoutSessionForUser` into focused helpers: customer resolution, URL building, Stripe session creation, and subscription state persistence. The current function in [service.ts#L81](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts#L81) mixes too many concerns.

4. Simplify webhook upsert matching to one repository call with deterministic key precedence, instead of 3 sequential lookups in [webhook.ts#L100](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts#L100), [webhook.ts#L106](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts#L106), and [webhook.ts#L115](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts#L115).

5. Move webhook debug/inspection helpers out of core state-transition logic into a dedicated billing debug file (`webhook-debug.ts`). `redactSecret`/payload/signature parsing currently lives beside business logic in [webhook.ts#L34](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts#L34).

6. Replace the generic single-function [billing.ts#L1](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/billing.ts#L1) with a clearer shared error utility (for example `billing-errors.ts`) and keep `BILLING_NOT_INITIALIZED_MESSAGE` there to remove repeated error translation patterns.

7. Remove small command boilerplate duplication in [api.remote.ts#L20](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/api.remote.ts#L20) and [api.remote.ts#L26](/C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/api.remote.ts#L26) by introducing a tiny authenticated-command wrapper inside billing API remote layer.


---

## Scouting Report: src-lib-features-collections.md
1. Make collection mutations subtree-aware, not single-row: rename should update descendant `collections.path` values; delete should remove the full subtree and all sheets/problems/uploads under it (current logic only touches the target row + direct sheets).  
[collections/service.ts#L45](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L45)  
[collections/service.ts#L89](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L89)

2. Extract path derivation/rename helpers into a shared collections module (e.g. `buildPath`, `replaceLeafSlug`, `isDescendantPath`) and reuse in server + offline sync to avoid drift.  
[collections/service.ts#L33](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L33)  
[sync/repository.ts#L345](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L345)

3. Extract “delete sheet dependencies” into one shared server helper (`problems` + `uploads` cleanup), then call it from both sheet delete and collection delete paths.  
[collections/service.ts#L100](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L100)  
[sheets/service.ts#L161](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L161)

4. Consolidate repeated collection ownership lookups (`id + userId`, `path + userId`) into small internal query helpers to reduce duplicated `where(and(eq(...), eq(...)))` blocks and standardize 404 behavior.  
[collections/service.ts#L17](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L17)  
[collections/service.ts#L52](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L52)

5. Add explicit conflict handling for path uniqueness on create/rename (return 409 with clear message), instead of relying on raw DB constraint errors.  
[schema.ts#L34](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/db/schema.ts#L34)  
[collections/service.ts#L35](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L35)

6. Enforce root collection invariants in service logic (block delete/rename of `path === ""`, or formalize virtual-root semantics) so bootstrap assumptions remain valid.  
[bootstrap.ts#L5](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/db/bootstrap.ts#L5)  
[collections/service.ts#L89](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L89)

Did not use `svelte-code-writer` because this scope is TypeScript server/client logic, not `.svelte`/`.svelte.ts` analysis.


---

## Scouting Report: src-lib-features-problems.md
1. Consolidate repeated problem-update queries into one helper in this feature (for example `updateProblemForUser(userId, id, patch)`), then reuse it in:
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:76),
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:93),
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:110),
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:127).

2. Split `extractProblemsForUser` into focused units: sheet ownership check, upload write, upload-record insert, state transition, extraction enqueue. The current function is doing too much orchestration in one block:
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:149).

3. Reorder extraction flow so sheet state is not set to `PROCESSING` before upload + DB insert success (or add compensation). Current order can leave stale state:
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:179).

4. Move grading heuristics out of `checkAnswerForUser` into a dedicated policy module (`isComplexStatement`, evidence checks, override decision), keeping service focused on I/O + LLM call:
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:264).

5. Move prompt/schema constants from service into feature-local contract/prompt files so `service.ts` is not carrying prompt-definition concerns:
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:14),
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:31).

6. Refactor extraction retry from recursive sheet-level retry to per-upload retry (`processSingleUploadExtraction(uploadId)`), with idempotency guard before inserts (at least by `sourceUploadId`) to prevent duplicate problems after partial success:
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:65),
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:220).

7. Fix misleading solving retry path: current `handleSolvingFailure` has retry/backoff shape but always ends in `FAILED`. Either implement real per-problem retries or remove retry logic entirely:
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:339).

8. Stop swallowing scheduler failures when enqueueing solving tasks; if scheduling fails, mark that problem `FAILED` (or persist a durable job) so problems do not remain `PENDING` while sheet is `READY`:
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:149).

9. Add guarded state transitions (`WHERE state='pending'` for solve start, `WHERE state='solving'` for solve finish) and clear stale error metadata on success:
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:248),
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:286).

10. Remove local duplication in `processing.ts` by extracting shared builders (`buildUploadWhere`, `buildProblemWhere`) and one `markProblemFailed` helper:
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:53),
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:190),
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:343).


---

## Scouting Report: src-lib-features-settings.md
1. In [`service.ts:7`](C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts:7), build a `patch` of defined fields first, and no-op (or throw) when itÔÇÖs empty. This prevents meaningless/fragile upserts (`set: {}`).

2. In [`service.ts:16`](C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts:16), stop using raw `input` twice; reuse one normalized `patch` for both `.values({ userId, ...patch })` and `.onConflictDoUpdate({ set: patch })`.

3. In [`service.ts:9`](C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts:9), extract the inline type into a named contract like `UpdateUserSettingsInput` (feature-local `types.ts`) to reduce signature noise and keep settings types centralized.

4. In [`service.ts:14`](C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts:14), inject `db`/`tx` instead of calling `getDb()` inside the function, so settings writes can participate in caller-owned transactions and are easier to test.

5. Expand this settings module to own read/default behavior too (e.g. `getUserSettingsByUserId` / `getOrDefaultUserSettingsByUserId`) and move settings fallback/default logic into this feature so callers donÔÇÖt duplicate it elsewhere.


---

## Scouting Report: src-lib-features-sheets.md
Skipped `svelte-code-writer`: this analysis stayed within `.ts` files only.

1. Move upload orchestration from client to server: creation, per-file extraction, and failure state updates are split today across [handle-upload.ts:23](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/client/handle-upload.ts:23), [api.remote.ts:15](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts:15), and [service.ts:180](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:180). Create one server command for “create sheet + process files” and keep client focused on UI/toasts.
2. In [handle-upload.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/client/handle-upload.ts), collapse dual `try/catch` into one flow and extract tiny pure helpers (`buildSheetName`, `normalizeErrorMessage`) to reduce branching noise.
3. Extract shared `SheetState` validation schema (currently duplicated as `sheetStateValues`) from [api.remote.ts:10](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts:10) and reuse it in sync validation to avoid repeated enum-to-picklist boilerplate.
4. Add an auth command wrapper for sheets remotes: both commands in [api.remote.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts) repeat `getAuthenticatedUserOrThrow()` and `{ userId: user.id }` mapping.
5. In [service.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts), extract ownership guards (`assertCollectionOwned`, `getOwnedSheetOrThrow`) to remove repeated lookup/404 patterns in create/update/state flows.
6. Move sheet-dependent deletion (`problems` + `uploads`) from [service.ts:161](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:161) into a shared helper reused by sheet and collection deletion paths for consistency.
7. Strengthen write-path guarantees in [service.ts:180](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:180): fail explicitly when `updateSheetStateForUser` affects no row, and consider DB-level uniqueness for sheet name scope to replace app-level conflict checks.


---

## Scouting Report: src-lib-features-sync.md
1. Split `client/repository.ts` into focused modules: read queries, write commands, and outbox helpers to reduce cross-concern coupling and simplify test scope.  
Refs: [repository.ts#L73](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L73), [repository.ts#L345](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L345), [repository.ts#L628](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L628)

2. Remove redundant local-change signaling by ensuring `notifyLocalChange()` is triggered once per user action (not both in mutators and `queueMutation`).  
Refs: [repository.ts#L131](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L131), [repository.ts#L398](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L398)

3. Decouple repository from Svelte runtime state (`syncState`); return domain results/events and let orchestration/UI apply state updates.  
Refs: [repository.ts#L23](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L23), [state.svelte.ts#L10](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/state.svelte.ts#L10)

4. Replace repeated problem-field mutation methods with one helper like `updateProblemLocalAndQueue({ userId, id, patch, mutation })`.  
Refs: [repository.ts#L528](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L528), [repository.ts#L585](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L585)

5. Extract shared sheet/context resolution logic used by multiple read methods into a single resolver function (with cached `collectionId -> path`).  
Refs: [repository.ts#L229](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L229), [repository.ts#L303](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L303)

6. Move presentation logic (title truncation/group label formatting) out of repository into a selector/view-model layer.  
Refs: [repository.ts#L26](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L26), [repository.ts#L73](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L73)

7. Remove UI/session side effects from `runner.ts` by injecting callbacks (`onRejectedMutations`, `onAuthExpired`, `onStatusChange`) from callers.  
Refs: [runner.ts#L2](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/runner.ts#L2), [runner.ts#L282](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/runner.ts#L282)

8. Make server dedupe atomic: replace `hasAppliedMutation` + `markMutationApplied` split flow with single `insert ... on conflict do nothing` transaction logic.  
Refs: [service.ts#L27](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts#L27), [service.ts#L48](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts#L48), [service.ts#L246](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts#L246)

9. Eliminate duplicated default-settings fallbacks by introducing one shared `getDefaultUserSettings(userId)` used on both client and server paths.  
Refs: [service.ts#L98](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/service.ts#L98), [repository.ts#L338](/C:/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L338)


---

## Scouting Report: src-lib-server.md
1. Split mixed concerns in [context.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/context.ts): move auth helpers (`getUser`, `getAuthenticatedUserOrThrow`) and platform helpers (`getUploadsBucketOrThrow`, `createBackgroundRunner`) into separate modules (e.g., `auth-context` vs `platform-context`).

2. In [context.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/context.ts), add one internal `getServerContext()` helper to fetch `getRequestEvent()` and typed `platform/env/context` once; remove repeated casts and repeated event reads.

3. In [db/index.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/db/index.ts), remove redundant `async` from `initDb` and either:
   - switch from global `_db` service-locator to dependency injection, or
   - keep global but make initialization idempotent and explicit (single assignment guard).

4. Move `ensureRootCollectionForUser` out of generic [db/bootstrap.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/db/bootstrap.ts) into sync-specific server code (itÔÇÖs sync-domain bootstrapping, not generic DB infra).

5. Make `ensureRootCollectionForUser` race-safe in [db/bootstrap.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/db/bootstrap.ts): replace read-then-insert with `insert ... on conflict do nothing` + select (or equivalent upsert flow) to avoid concurrent duplicate-root errors.

6. Break monolithic [db/schema.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/db/schema.ts) into feature schema files (auth, billing, sync/core content) and re-export from one index; current file mixes unrelated domains and is hard to evolve safely.

7. In [llm.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/llm.ts), split `structuredLLMCall` into smaller helpers (`buildPrompt`, `parseJsonResponse`, `validateSchema`, `emitTrace`) to remove repeated trace payload construction and reduce branching complexity.

8. In [llm.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/llm.ts), remove redundant logging (`console.error` + trace for same failure), centralize default model/temperature constants, and collapse unused flexibility (JSON-only call path currently makes `text/plain` branch unnecessary unless you plan to expose it).


---

## Scouting Report: src-lib-utils.md
1. In [`index.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/index.ts#L1), split exports by runtime (`shared` vs `client`) so server-safe imports donÔÇÖt pull in client-only modules like [`remote-action.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/remote-action.ts#L1).

2. Move [`polling.svelte.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/polling.svelte.ts#L3) out of generic `utils` into a feature/client location (it is sync-specific in practice), and keep `utils` focused on cross-feature pure helpers.

3. Refactor [`polling.svelte.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/polling.svelte.ts#L55) to remove async start/stop race (`result.then(...)` without staleness guard) and centralize poll gating (currently duplicated in both `$effect` and `runRefresh`).

4. In [`colors.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/colors.ts#L1), remove duplicated color-conversion logic by making `hueToHex` a thin wrapper over `hslToHex(h, 100, 50)` (single source of truth).

5. In [`types.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/types.ts#L1), replace repetitive conditional aliases with a single distributive omit helper; keep `WithoutChild/WithoutChildren/WithoutChildrenOrChild` as thin aliases.

6. In [`markdown.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/markdown.ts#L15), simplify the render pipeline by removing redundant preprocessing passes (`normalizeDisplayMath` + `renderDisplayMath` overlap), and isolate cache behavior into a small helper for clearer responsibilities.

7. In [`base64.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/base64.ts#L1), separate browser-only `fileToBase64` from byte/base64 transforms, and harden data-url parsing (`split(",")[1]` assumption) to avoid silent malformed input handling.


---

## Scouting Report: src-routes.md
1. Extract a shared `loadWithSyncFallback` route helper (lookup, stale-key check, `syncNow` retry, delayed “unavailable” timer) and reuse it in:
[+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:87), [+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte:88), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+page.svelte:42), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte:91).

2. Centralize route param parsing/validation (`collectionPath`, `sheetSlug`, `problemId`) into one helper to remove repeated `page.params` + throw logic:
[+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte:34), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+page.svelte:20), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte:35).

3. Add a small mutation wrapper (`withUserSync` / `mutateLocalThenSync`) for repeated “guard userId -> local write -> sync -> error handling” flows:
[+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:244), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/settings/+page.svelte:48), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte:246).

4. Replace the large dialog switchboard with a config-driven dialog map (or dedicated dialog controller) to remove repeated `onOpenChange` and `if (dialog.kind === ...)` branches:
[+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:449).

5. Consolidate near-identical dialog internals (`handleConfirm`, `handleCancel`, open-reset effect) into reusable dialog primitives (`InputDialog`, `ConfirmDialog`, `SelectDialog`):
[create-collection-dialog.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/create-collection-dialog.svelte:17), [rename-collection-dialog.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/rename-collection-dialog.svelte:19), [move-sheet-dialog.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/move-sheet-dialog.svelte:33).

6. Move drawing serialization utilities to a shared module (single source of truth):
[handwriting-input.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/handwriting-input.svelte:159), [index.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/problem-submission/index.svelte:73).

7. Extract duplicated mobile bottom nav into one snippet/component:
[+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte:298), [+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte:398).

8. Unify session/profile bootstrap + signout cleanup into shared auth/session helpers to avoid divergence:
[+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/+layout.svelte:32), [user-menu.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/user-menu.svelte:259), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/auth/+page.svelte:42).


---


