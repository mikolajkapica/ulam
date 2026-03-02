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
