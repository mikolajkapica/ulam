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
