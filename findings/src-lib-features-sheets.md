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
