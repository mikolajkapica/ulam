1. Collapse the repetitive local read wrappers in [repository.read.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.read.ts): generate `get*Local`/`subscribe*Local` via small helper factories instead of hand-writing each fallback/body/options wrapper.

2. Extract a shared `loadSheetContextTx` flow in [repository.read.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.read.ts) for `querySheetLayoutTx`, `querySheetPageTx`, and `queryProblemPageTx` (they repeat `resolveSheetContextTx` + related scans/filtering patterns).

3. Remove or narrow unused `userId` parameters in read APIs in [repository.read.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.read.ts) where authorization is not actually checked, to simplify call sites and avoid false guarantees.

4. Replace the repeated `mutateWithReplicache(async (rep) => rep.mutate.xxx(...))` boilerplate in [repository.write.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.write.ts) with a generic mutation invoker; keep thin typed wrappers only where they add defaults/return values.

5. Normalize small repeated guard/parse patterns in [route-params.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/route-params.ts) and [session.svelte.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/session.svelte.ts) using shared helpers (`requireParam`, `readStorageJson`, browser guard wrapper).

6. Split [runner.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/runner.ts) into lifecycle/status/listener concerns, and centralize status derivation + auth-error classification (currently repeated across `onSync`, `onOnlineChange`, `syncNow`, and event handlers).

7. Convert the large mutation `switch` in [server/replicache.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/replicache.ts) into a handler registry (`schema + executor`) to remove repeated parse/assert/call blocks.

8. Extract snapshot/hash/patch-building utilities from [server/replicache.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/replicache.ts) into a dedicated module, and use a generic `appendPutOps(records, keyFn)` helper instead of four near-identical patch loops.

9. Move root-collection bootstrap out of hot pull path (`ensureRootCollectionForUser` currently called inside snapshot build) by initializing at user provisioning/login, or gate with a one-time check ([server/root-collection.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/root-collection.ts), [server/replicache.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/server/replicache.ts)).
