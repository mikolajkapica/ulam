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
