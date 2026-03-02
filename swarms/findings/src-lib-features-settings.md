1. **Data models currently being synced (in this folder)**
- `userSettings` only, via DB upsert in [`service.ts:30`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L30 ).
- Fields visible here: `userId`, `defaultInputMode`, `defaultHighlighting` from [`types.ts:6`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/types.ts#L6 ) and defaults in [`defaults.ts:6`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/shared/defaults.ts#L6 ).

2. **Every Mutation/Action found**
- `updateUserSettingsByUserId(userId, input)` (write/upsert) in [`service.ts:20`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L20 ).
- `buildSettingsPatch(input)` (partial-update helper) in [`service.ts:6`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L6 ).
- Read actions (not mutations): `getUserSettingsByUserId` [`service.ts:39`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L39 ), `getOrDefaultUserSettingsByUserId` [`service.ts:49`]( /C:/Users/mkapica/Desktop/ulam/src/lib/features/settings/server/service.ts#L49 ).

3. **How UI subscribes to these changes (in this folder)**
- No UI subscription code exists here.
- No hooks/stores/listeners (`subscribe`, Svelte stores, `api.post`, client sync hooks) were found in `src/lib/features/settings`.

4. **Concise Replicache Migration Target (for this folder)**
- Target record: `userSettings/{userId}`.
- Mutator target: `updateUserSettings` with partial patch semantics (current `buildSettingsPatch` behavior).
- Subscription target: replace server read call usage with `rep.query`/subscription for `userSettings/{userId}`.
- Defaulting target: keep fallback behavior from `getDefaultUserSettings` when no record exists.
- Conflict target: replace DB `onConflictDoUpdate` with Replicache server-side mutator apply logic (equivalent upsert semantics).
- Versioning target: no manual versioning found here; Replicache metadata/versioning would be net-new.
