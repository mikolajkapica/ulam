1. Extract a shared `loadWithSyncFallback` route helper (lookup, stale-key check, `syncNow` retry, delayed “unavailable” timer) and reuse it in:
[+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:87), [+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte:88), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+page.svelte:42), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte:91).

2. Centralize route param parsing/validation (`collectionPath`, `sheetSlug`, `problemId`) into one helper to remove repeated `page.params` + throw logic:
[+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte:34), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+page.svelte:20), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte:35).

3. Add a small mutation wrapper (`withUserSync` / `mutateLocalThenSync`) for repeated “guard userId -> local write -> sync -> error handling” flows:
[+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:244), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/settings/+page.svelte:48), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte:246).

4. Replace the large dialog switchboard with a config-driven dialog map (or dedicated dialog controller) to remove repeated `onOpenChange` and `if (dialog.kind === ...)` branches:
[+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/+page.svelte:449).

5. Consolidate near-identical dialog internals (`handleConfirm`, `handleCancel`, open-reset effect) into reusable dialog primitives (`InputDialog`, `ConfirmDialog`, `SelectDialog`):
[create-collection-dialog.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/create-collection-dialog.svelte:17), [rename-collection-dialog.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/rename-collection-dialog.svelte:19), [move-sheet-dialog.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/move-sheet-dialog.svelte:33).

6. Move drawing serialization utilities to a shared module (single source of truth):
[handwriting-input.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/handwriting-input.svelte:159), [index.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/problem-submission/index.svelte:73).

7. Extract duplicated mobile bottom nav into one snippet/component:
[+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte:298), [+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte:398).

8. Unify session/profile bootstrap + signout cleanup into shared auth/session helpers to avoid divergence:
[+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/+layout.svelte:32), [user-menu.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/components/user-menu.svelte:259), [+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/auth/+page.svelte:42).
