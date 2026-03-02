# Global Migration Plan - Mon Mar  2 04:15:10 CET 2026


## Findings from src-lib-domain-ts.md
Scope: [src/lib/domain.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/domain.ts)

1. Replace repeated enum boilerplate (`CONST`, `type`, `*_VALUES`) with one helper like `defineStringEnum(...)` that returns `values`, `set`, and optional `isX` guard.
2. Refactor `parseSubmissionMode` to use a generic enum guard (`isSubmissionMode`) instead of `raw === DRAW`, so new modes don’t require parser rewrites.
3. Move `parseSubmissionMode` out of global `domain.ts` into a problem-submission shared module (it is feature-specific, not global domain state).
4. Move `isProblemInFlight` and `PROBLEM_IN_FLIGHT_STATES` into a problems-specific shared file (or `features/problems/shared/state.ts`) to keep `domain.ts` as pure constants/types.
5. Split `domain.ts` by bounded context (`settings-modes`, `problem-state`, `sheet-state`, `submission-mode`) and re-export via a barrel to reduce coupling and import churn.
6. Add focused tests for enum parsing/guards and `isProblemInFlight` behavior after extraction (null/undefined/invalid value cases).

---

## Findings from src-lib-features-auth.md
No `.svelte` files exist under this feature, so `svelte-code-writer` was not needed.

1. Remove dead export wrapper [initializer.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:1) and import [create-auth.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/create-auth.ts:14) directly (or replace with a real `index.ts` barrel used consistently).
2. Create one shared auth constants module for `AUTH_BASE_PATH`, provider/db constants, and account-linking defaults; consume it from both [client.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/auth/client.ts:3) and [create-auth.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/create-auth.ts:18) to prevent config drift.
3. Move request-invariant setup out of `createAuth` in [create-auth.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/create-auth.ts:15): compute `authEnv`, `socialProviders`, and trusted provider list once at module scope; keep only event-specific values (`baseURL`, cookies plugin) inside the function.
4. Replace `buildSocialProviders` + `getTrustedProviders` split in [config.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/config.ts:10) with a single typed provider-source (`const SOCIAL_PROVIDERS = [...] as const`) and derive both objects/lists from it; removes `Object.keys(...) as ...` casting.
5. De-duplicate env schema boilerplate in [env.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/env.ts:3) by defining required env keys once (tuple constant) and deriving both `AuthEnv` type and `getAuthEnv()` construction from that list.
6. Move account config assembly out of [create-auth.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/create-auth.ts:25) into a small builder in `config.ts` so `createAuth` is just wiring (secret/baseURL/db/plugins + prepared config).

---

## Findings from src-lib-features-billing.md
No `.svelte` files exist in this billing area, so `svelte-code-writer` wasn’t needed.

1. Create a `billing config` module to centralize env parsing/validation and URL construction (`STRIPE_SECRET_KEY`, `STRIPE_SUBSCRIPTION_PRICE_ID`, optional portal config, `/app` return URL), then replace duplicated checks in [stripe.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/stripe.ts), [service.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts), and webhook route wiring.
2. Introduce a typed billing status model (`Stripe.Subscription.Status | "pending_checkout" | "checkout_completed"`) and constants, then replace scattered string literals in [service.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts), [webhook.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts), and [subscription-status.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/subscription-status.ts).
3. Extract Stripe-to-DB mapping into one function (subscription/customer/price/currentPeriod/cancel flags) and reuse it across webhook handlers to remove repeated `upsertSubscription` payload assembly in [webhook.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts).
4. Refactor repository lookup duplication by replacing `findByUserId`/`findByStripeSubscriptionId`/`findByStripeCustomerId` with a single typed finder helper plus a deterministic key-priority strategy in [subscription-repository.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/subscription-repository.ts).
5. Move missing-table tolerance inside repository “safe” methods (e.g., `getSubscriptionByUserIdSafe`, `upsertSubscriptionSafe`) so callers stop passing `{ allowMissingTable: true }` repeatedly from [service.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts) and [webhook.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts).
6. Normalize auth guard behavior in [api.remote.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/api.remote.ts) so queries/commands use one shared policy helper (currently redirect vs 401 behavior is split across code paths).
7. Remove the unused re-export file [billing.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/billing.ts) or repurpose it as the single public server entrypoint for billing internals.

---

## Findings from src-lib-features-collections.md
`Skill note:` I skipped `svelte-code-writer` because `src/lib/features/collections` contains only `.ts` files (no `.svelte` / `.svelte.ts`).

1. Wrap multi-step writes in DB transactions in [src/lib/features/collections/server/service.ts:170](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts:170) and [src/lib/features/collections/server/service.ts:211](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts:211) so rename/delete can’t partially apply on failure.
2. Extract path-subtree queries into private helpers (e.g. `listDescendantsByPath`, `listSubtreeCollectionIds`) to remove repeated `eq(userId)` + `like(path, ".../%")` / `or(eq(path), like(...))` patterns in [service.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts).
3. Replace per-row descendant rename loop in [src/lib/features/collections/server/service.ts:182](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts:182) with a set-based SQL update (single statement) to simplify logic and avoid N updates.
4. Normalize `newName` handling in [src/lib/features/collections/server/service.ts:127](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts:127) from truthy check to `!== undefined`, then validate/slug-check once so empty-string behavior is explicit.
5. Consolidate conflict handling: avoid “pre-check then write then catch” duplication (create/update) by using one conflict-mapping path around the write and a single helper for 409 translation in [service.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts).
6. Move root invariants to shared policy (`ROOT_COLLECTION_PATH`, `assertMutableCollection`) instead of hardcoding `""` in [src/lib/features/collections/server/service.ts:49](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts:49) to make rules reusable and consistent.
7. Keep [src/lib/features/collections/shared/path.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/shared/path.ts) purely path transforms; move business checks (mutability/conflict policy) out of service hotspots into a small domain-policy module.

---

## Findings from src-lib-features-problems.md
1. Consolidate ownership/state DB helpers into one place (currently duplicated across problems service + processing): [service.ts:41](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:41), [service.ts:116](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:116), [processing.ts:84](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:84), [processing.ts:28](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:28).

2. Extract a single “start extraction” path used by both upload + retry flows: [service.ts:182](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:182), [service.ts:236](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:236).

3. Replace duplicate extraction idempotency checks with one durable mechanism (status/transaction/upsert), since checks are repeated and still race-prone: [processing.ts:218](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:218), [processing.ts:181](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:181), [processing.ts:261](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:261).

4. Make problem solving claim atomic (single conditional transition) and only fail in-flight problems to avoid state clobbering: [processing.ts:394](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:394), [processing.ts:54](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:54).

5. Extract retry/backoff bookkeeping (`retryCount` set/reset + delay) into a helper to simplify control flow: [processing.ts:268](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:268).

6. Collapse thin problem patch wrappers into one typed patch API (keep only specific normalization logic like drawing height): [service.ts:129](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:129), [service.ts:141](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:141), [service.ts:153](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:153), [service.ts:165](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:165).

7. Split `service.ts` by responsibility (`extraction` vs `answer-check`) and remove redundant cast in grading path: [service.ts:182](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:182), [service.ts:265](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:265), [service.ts:310](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:310).

8. Remove repeated command context setup in remote API handlers via a shared helper: [api.remote.ts:34](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts:34), [api.remote.ts:87](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts:87).

No `.svelte`/`.svelte.ts` files are in this area, so `svelte-code-writer` was not needed.

---

## Findings from src-lib-features-settings.md
No `.svelte` files are in this area, so `svelte-code-writer` was not needed.

1. Replace the hand-written patch builder in [src/lib/features/settings/server/service.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L6) with a shared `pickDefined`/`hasChanges` helper to remove field-by-field duplication and `Object.keys` checks.
2. Extract a pure `mergeUserSettings(existing, patch)` helper into shared settings logic (near [src/lib/features/settings/shared/defaults.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/settings/shared/defaults.ts)) and reuse it in server update + local mutator flow ([src/lib/mutators.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/mutators.ts#L812)).
3. Remove type drift risk by moving `UpdateUserSettingsInput` from [src/lib/features/settings/server/types.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/types.ts) to a shared settings type and deriving it from the canonical settings shape (`Partial<Omit<UserSettings, "userId">>`).
4. Centralize defaulting semantics: keep one authoritative default object/function and use it consistently in read fallback ([src/lib/features/settings/server/service.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L49)) and local fallback ([src/lib/mutators.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/mutators.ts#L820)).
5. Add explicit return types to defaults and service getters (using DB `UserSettings` type from [src/lib/server/db/schema/settings.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/db/schema/settings.ts#L23)) so future field additions fail at compile time instead of silently drifting.

---

## Findings from src-lib-features-sheets.md
`svelte-code-writer` was not needed here (no `.svelte`, `.svelte.ts`, or `.svelte.js` files under `src/lib/features/sheets`).

1. Consolidate duplicate sheet-conflict logic into one helper (e.g. `assertSheetNameAvailable`) and call it from both create/update paths ([service.ts:67](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:67), [service.ts:103](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:103), [service.ts:205](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:205)).
2. Fix and simplify update branching by using explicit `undefined` checks everywhere (not truthy checks), then compute `nextName`/`nextCollectionId` once before validation and patch build ([service.ts:192](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:192), [service.ts:204](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:204), [service.ts:218](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:218)).
3. Replace `Record<string, unknown>` patch with a typed patch shape from `schema.sheets.$inferInsert` (or explicit field union) to make updates safer and self-documenting ([service.ts:218](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:218)).
4. Move query-style helpers into a small sheets repository module (`assertCollectionOwned`, `getOwnedSheetOrThrow`, `findConflictingSheetId`) so `service.ts` keeps orchestration only ([service.ts:32](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:32), [service.ts:50](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:50), [service.ts:67](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:67)).
5. Extract multi-file upload orchestration into a dedicated batch function (likely in problems service) to avoid per-file repeated ownership/state work and last-file flag plumbing in sheets ([service.ts:153](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:153), [service.ts:160](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:160)).
6. Unify upload payload contract (`fileData/mimeType/fileName`) into one shared schema+type used by client, remote API, and service to remove drift ([handle-upload.ts:5](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/client/handle-upload.ts:5), [api.remote.ts:15](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts:15), [service.ts:13](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:13)).
7. Make deletes transaction-friendly by letting dependency deletion accept a `db/tx` handle and running dependency+sheet deletes atomically ([dependencies.ts:4](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/dependencies.ts:4), [service.ts:240](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts:240)).
8. Remove or quarantine currently unused remote commands (`createSheet`, `updateSheetState`) to reduce dead surface area if `uploadSheet` is the only active entry point ([api.remote.ts:30](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts:30), [api.remote.ts:50](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts:50)).

---

## Findings from src-lib-features-sync.md
1. Collapse the repetitive local read wrappers in [repository.read.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.read.ts): generate `get*Local`/`subscribe*Local` via small helper factories instead of hand-writing each fallback/body/options wrapper.

2. Extract a shared `loadSheetContextTx` flow in [repository.read.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.read.ts) for `querySheetLayoutTx`, `querySheetPageTx`, and `queryProblemPageTx` (they repeat `resolveSheetContextTx` + related scans/filtering patterns).

3. Remove or narrow unused `userId` parameters in read APIs in [repository.read.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.read.ts) where authorization is not actually checked, to simplify call sites and avoid false guarantees.

4. Replace the repeated `mutateWithReplicache(async (rep) => rep.mutate.xxx(...))` boilerplate in [repository.write.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.write.ts) with a generic mutation invoker; keep thin typed wrappers only where they add defaults/return values.

5. Normalize small repeated guard/parse patterns in [route-params.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/route-params.ts) and [session.svelte.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/session.svelte.ts) using shared helpers (`requireParam`, `readStorageJson`, browser guard wrapper).

6. Split [runner.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/runner.ts) into lifecycle/status/listener concerns, and centralize status derivation + auth-error classification (currently repeated across `onSync`, `onOnlineChange`, `syncNow`, and event handlers).

7. Convert the large mutation `switch` in [server/replicache.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/replicache.ts) into a handler registry (`schema + executor`) to remove repeated parse/assert/call blocks.

8. Extract snapshot/hash/patch-building utilities from [server/replicache.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/replicache.ts) into a dedicated module, and use a generic `appendPutOps(records, keyFn)` helper instead of four near-identical patch loops.

9. Move root-collection bootstrap out of hot pull path (`ensureRootCollectionForUser` currently called inside snapshot build) by initializing at user provisioning/login, or gate with a one-time check ([server/root-collection.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/root-collection.ts), [server/replicache.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/replicache.ts)).

---

## Findings from src-lib-server.md
Skill note: I did not use `svelte-code-writer` because this review stayed in TypeScript server modules (`src/lib/server`) and no `.svelte`/`.svelte.ts` analysis was needed.

1. Unify request-context helpers into one module: merge the split between [context-internal.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/context-internal.ts#L1), [auth-context.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/auth-context.ts#L1), and [platform-context.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/platform-context.ts#L1) to remove repeated `getServerContext()` calls and simplify imports.
2. Remove duplicated platform typing: replace local `PlatformBindings` in [context-internal.ts:3](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/context-internal.ts#L3) with `App.Platform` (already defined in `src/app.d.ts`) to avoid drift.
3. Extract trace-state helper in `structuredLLMCall`: dedupe repeated trace context spreading around [llm.ts:360](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/llm.ts#L360), [llm.ts:381](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/llm.ts#L381), [llm.ts:401](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/llm.ts#L401), and [llm.ts:420](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/llm.ts#L420).
4. Split `llm.ts` by responsibility: move JSON cleanup/parsing, tracing, and provider call logic out of [llm.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/llm.ts#L1) so `structuredLLMCall` is orchestration-only.
5. Move LaTeX-specific JSON fix out of generic LLM core: [fixBackslashesInJsonStrings](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/llm.ts#L172) has math/LaTeX heuristics, so it should be feature-level (problems pipeline) or behind an optional parser strategy.
6. Refactor DB initialization away from a single mutable global: [db/index.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/db/index.ts#L5) currently throws on different bindings; use a per-binding cache (`WeakMap`) or request-scoped DB injection for safer dev/test/runtime behavior.
7. Remove dead/extra indirection in DB exports: [db/bootstrap.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/db/bootstrap.ts#L1) appears unused and should be deleted or made the real import path.
8. Standardize server import surface: either enforce the barrel [context.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/context.ts#L1) everywhere or remove it; mixed direct-vs-barrel imports create avoidable inconsistency.

---

## Findings from src-lib-utils.md
1. Collapse redundant barrel layers in [`index.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/index.ts:1), [`shared.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/shared.ts:1), and [`client.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/client.ts:1). `client.ts` appears unused, and `shared.ts` is only re-export glue.

2. Remove the pass-through module [`polling.svelte.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/polling.svelte.ts:1) (single re-export) by importing directly from [`features/sync/client/polling.svelte.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/polling.svelte.ts:3), or move the real implementation into `utils` if you want `utils` to be the canonical boundary.

3. Split concerns in [`remote-action.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/remote-action.ts:1): keep action orchestration separate from toast loading (`getToastApi`). This simplifies testing and makes the runner reusable without UI side effects.

4. Move markdown rendering from generic `utils` into a dedicated markdown module (currently [`markdown.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/markdown.ts:1)) since it is stateful (global cache) and domain-heavy (KaTeX + masking). Keep only small pure helpers in `utils`.

5. Refactor markdown cache behavior in [`markdown.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/markdown.ts:12) to an explicit LRU/size-bytes strategy (or disable/limit on server render paths) to avoid long-lived process cache of user content.

6. Deduplicate `hslToHex` logic by replacing the local copy in [`handwriting-input.svelte`](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/handwriting-input.svelte:36) with [`utils/colors.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/colors.ts:5), optionally adding a shared `buildColorGrid` helper.

7. Clarify runtime boundaries in base64 helpers: keep browser-only file conversion in [`base64-browser.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/base64-browser.ts:3), and make server/client-safe encode/decode entry points explicit instead of relying on globals in [`base64.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/base64.ts:10).

---

## Findings from src-routes.md
1. Extract a shared `useSyncedResource` hook for the repeated `hasLoaded/isResolving/showUnavailable/timer/stale-key + loadWithSyncFallback + subscribe` flow.  
Refs: [workspace page](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:117), [sheet page](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+page.svelte:42), [sheet layout](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte:82), [problem page](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte:66)

2. Centralize route identity derivation (`userId`, `collectionPath`, `sheetSlug`, `problemId`) into a small helper to remove repeated `$derived.by(...)` blocks.  
Refs: [workspace](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:84), [settings](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/settings/+page.svelte:29), [sheet](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+page.svelte:25), [problem](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte:39)

3. Move drawing serialization/utilities and shared drawing types into one module (currently duplicated).  
Refs: [handwriting input](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/handwriting-input.svelte:159), [problem submission](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/problem-submission/index.svelte:72)

4. Move `useProblemDraft` out of the component into `problem-draft.svelte.ts` (testable, reusable, much smaller component).  
Ref: [problem submission](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/problem-submission/index.svelte:259)

5. Consolidate workspace CRUD handlers behind one typed action factory (`runRemoteAction + userId guard` repeats heavily).  
Ref: [workspace page handlers](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:297)

6. Standardize route href construction via `resolve(...)` helpers; remove manual string concatenation/splitting for app routes.  
Refs: [collections section](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/collections-section.svelte:22), [sheets section](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/sheets-section.svelte:68), [workspace header](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/workspace-header.svelte:34)

7. Remove dialog boilerplate by introducing shared dialog handlers (`confirm/cancel/close/reset-on-open` repeats across multiple dialogs).  
Refs: [create collection dialog](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/create-collection-dialog.svelte:17), [rename collection dialog](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/rename-collection-dialog.svelte:19), [rename sheet dialog](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/rename-sheet-dialog.svelte:19), [delete collection dialog](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/delete-collection-dialog.svelte:14), [delete sheet dialog](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/delete-sheet-dialog.svelte:18), [move sheet dialog](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/move-sheet-dialog.svelte:33), [color dialog](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/change-collection-color-dialog.svelte:20)

8. Deduplicate auth/session lifecycle logic (`getSession`, local profile cache, sign-out cleanup) into shared auth client helpers.  
Refs: [app layout](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/+layout.svelte:32), [auth page](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/auth/+page.svelte:43), [user menu](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/user-menu.svelte:240)

9. Extract shared Replicache endpoint scaffolding (`getUserIdOrThrow`, JSON parse/validate, version checks) used in both push/pull routes.  
Refs: [pull](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/api/replicache/pull/+server.ts:16), [push](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/api/replicache/push/+server.ts:34)

10. Collapse duplicated settings update logic into a single typed updater (`modeKey + schema + toast copy`).  
Ref: [settings page](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/settings/+page.svelte:69)

---

