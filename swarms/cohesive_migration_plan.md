# Cohesive Migration Plan and Execution (Mar 2, 2026)

## Phase 1: Shared Domain Contracts
- [x] Add typed enum value arrays in `src/lib/domain.ts` (`*_VALUES` exports).
- [x] Add reusable domain predicates/parsers (`isProblemInFlight`, `parseSubmissionMode`).
- [x] Replace local enum picklist duplication in sync/sheets/problems/settings code paths.

## Phase 2: Auth and Billing Architecture
- [x] Refactor auth into explicit request-bound factory (`createAuth(event)`) and split static config/env validation:
  - `src/lib/features/auth/server/create-auth.ts`
  - `src/lib/features/auth/server/config.ts`
  - `src/lib/features/auth/server/env.ts`
- [x] Update hook integration to use request-scoped auth.
- [x] Introduce billing repository/status/error layers:
  - `subscription-repository.ts`
  - `subscription-status.ts`
  - `billing-errors.ts`
- [x] Move webhook debug helpers into `webhook-debug.ts`.
- [x] Simplify billing remotes with shared authenticated command wrapper.

## Phase 3: Collections, Sheets, Settings, Sync Server
- [x] Add shared collection path helpers (`buildCollectionPath`, `replaceLeafSlug`, `replacePathPrefix`, `isDescendantPath`).
- [x] Refactor collections service for subtree-aware rename/delete and root invariants.
- [x] Add shared sheet dependency cleanup helper reused by sheet/collection deletion.
- [x] Refactor sheets service with ownership guards and explicit not-found validation on state writes.
- [x] Refactor settings service:
  - `UpdateUserSettingsInput` contract
  - defined patch-only updates
  - injectable db argument
  - read/default helpers.
- [x] Add shared user-settings defaults helper and use in client/server fallback paths.
- [x] Move root collection bootstrap to sync domain module and make creation race-safe via `onConflictDoNothing`.
- [x] Replace sync dedupe read-then-write with insert-first marker flow and rollback marker on mutation rejection.

## Phase 4: Problems Extraction/Solving Reliability
- [x] Extract prompts/contracts/grading policy into feature-local modules.
- [x] Consolidate repeated problem update writes into shared helper.
- [x] Reorder extraction path to avoid marking sheet `PROCESSING` before upload persistence succeeds.
- [x] Refactor processing with:
  - shared where-builders (`buildUploadWhere`, `buildProblemWhere`)
  - shared failure helper (`markProblemFailed`)
  - per-upload retry loop
  - idempotency guard by `sourceUploadId`
  - guarded solve transitions (`pending -> solving -> solved`).

## Phase 5: Route and Client UX Convergence
- [x] Add shared route helpers:
  - `loadWithSyncFallback`
  - `route-params`
  - `mutateLocalThenSync`.
- [x] Apply helpers to key app routes (`collection`, `sheet`, `problem`, `settings`) to remove duplicated fallback/mutation flows.
- [x] Replace in-flight state duplication with `isProblemInFlight` usage in sheet/problem views.
- [x] Replace local submission mode normalization with `parseSubmissionMode`.
- [x] Resolve Svelte autofixer `href` issues by routing links through `resolve(...)`.

## Phase 6: Utility Hardening
- [x] Remove duplicated color conversion implementation (`hueToHex` -> `hslToHex`).
- [x] Split browser-only base64 file conversion into `base64-browser.ts`.
- [x] Harden data URL parsing with explicit validation.
- [x] Refactor polling helper to avoid async start/stop races and centralize gating.

## Validation Notes
- Svelte autofixer was run on all touched `.svelte` files.
- Full project `check`/`lint` could not be executed because local toolchain binaries (`bun`, `svelte-check`) are unavailable in this environment.
