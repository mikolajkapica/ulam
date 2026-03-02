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
