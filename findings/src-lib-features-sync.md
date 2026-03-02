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
