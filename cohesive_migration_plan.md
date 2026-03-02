# Cohesive Codebase Migration Plan

## Objective
Unify duplicated logic, tighten feature boundaries, and remove drift-prone glue across auth, billing, sync, settings, routes, and shared utilities while keeping runtime behavior stable.

## Phase 1 - Shared Domain and Settings Contracts
- Normalize enum and parser helpers in `src/lib/domain.ts`.
- Centralize settings patch/default/merge behavior in `src/lib/features/settings/shared/*`.
- Use shared settings patch logic in both server services and local mutators.

Status: Executed.

## Phase 2 - Auth and Billing Configuration Boundaries
- Keep auth constants in a shared module and compute request-invariant auth config once.
- Centralize Stripe/billing env and URL construction in one config module.
- Introduce typed billing workflow statuses and use safe repository accessors for missing-table tolerant reads/writes.

Status: Executed.

## Phase 3 - Sync and API Surface Deduplication
- Replace repetitive local mutation wrappers with a generic typed mutation invoker.
- Extract shared Replicache HTTP helpers (auth guard, JSON parse, payload validation, version checks).
- Reuse shared helpers in both `/api/replicache/pull` and `/api/replicache/push`.

Status: Executed.

## Phase 4 - Route and Utility Cleanup
- Remove dead utility pass-through barrels and keep one canonical `utils` export surface.
- Remove legacy polling pass-through module and import polling helper directly from sync feature.
- Replace duplicated `hslToHex` implementation in handwriting UI with the shared color utility.

Status: Executed.

## Validation
- `bun run check` -> pass
- `bun run lint` -> pass
