1. In [src/lib/domain.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/domain.ts), export typed `..._VALUES` arrays once (e.g., `SUBMISSION_MODE_VALUES`, `SHEET_STATE_VALUES`, `DEFAULT_INPUT_MODE_VALUES`, `DEFAULT_HIGHLIGHTING_MODE_VALUES`) so other files stop repeating `Object.values(...) as [T, ...T[]]`.
2. Add domain predicates in [src/lib/domain.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/domain.ts), especially `isProblemInFlight(state)` for `pending|processing|solving`, and reuse it in:
   [src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/+layout.svelte)
   [src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/+page.svelte)
3. Move untyped-to-domain parsing helpers into domain (or `domain/parsers.ts`), e.g. `parseSubmissionMode(raw)`, and replace local normalization in:
   [src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/problem-submission/index.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/problem-submission/index.svelte)
4. Centralize Valibot picklist sources from domain values, so these files import shared constants instead of defining local schema value arrays:
   [src/lib/features/sync/types.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/types.ts)
   [src/lib/features/sheets/api.remote.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/api.remote.ts)
   [src/lib/features/problems/api.remote.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts)
   [src/routes/app/settings/+page.svelte](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/settings/+page.svelte)
5. If this file keeps growing, split [src/lib/domain.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/domain.ts) by bounded context (`domain/problem.ts`, `domain/sheet.ts`, `domain/settings.ts`) and keep an index barrel for imports.

No `svelte-code-writer` skill was needed for this pass (analysis centered on TS domain modeling and cross-file duplication).
