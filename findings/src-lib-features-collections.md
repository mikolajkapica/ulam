1. Make collection mutations subtree-aware, not single-row: rename should update descendant `collections.path` values; delete should remove the full subtree and all sheets/problems/uploads under it (current logic only touches the target row + direct sheets).  
[collections/service.ts#L45](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L45)  
[collections/service.ts#L89](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L89)

2. Extract path derivation/rename helpers into a shared collections module (e.g. `buildPath`, `replaceLeafSlug`, `isDescendantPath`) and reuse in server + offline sync to avoid drift.  
[collections/service.ts#L33](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L33)  
[sync/repository.ts#L345](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/repository.ts#L345)

3. Extract “delete sheet dependencies” into one shared server helper (`problems` + `uploads` cleanup), then call it from both sheet delete and collection delete paths.  
[collections/service.ts#L100](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L100)  
[sheets/service.ts#L161](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sheets/server/service.ts#L161)

4. Consolidate repeated collection ownership lookups (`id + userId`, `path + userId`) into small internal query helpers to reduce duplicated `where(and(eq(...), eq(...)))` blocks and standardize 404 behavior.  
[collections/service.ts#L17](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L17)  
[collections/service.ts#L52](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L52)

5. Add explicit conflict handling for path uniqueness on create/rename (return 409 with clear message), instead of relying on raw DB constraint errors.  
[schema.ts#L34](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/db/schema.ts#L34)  
[collections/service.ts#L35](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L35)

6. Enforce root collection invariants in service logic (block delete/rename of `path === ""`, or formalize virtual-root semantics) so bootstrap assumptions remain valid.  
[bootstrap.ts#L5](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/server/db/bootstrap.ts#L5)  
[collections/service.ts#L89](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/collections/server/service.ts#L89)

Did not use `svelte-code-writer` because this scope is TypeScript server/client logic, not `.svelte`/`.svelte.ts` analysis.
