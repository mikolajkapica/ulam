1. Split mixed concerns in [context.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/context.ts): move auth helpers (`getUser`, `getAuthenticatedUserOrThrow`) and platform helpers (`getUploadsBucketOrThrow`, `createBackgroundRunner`) into separate modules (e.g., `auth-context` vs `platform-context`).

2. In [context.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/context.ts), add one internal `getServerContext()` helper to fetch `getRequestEvent()` and typed `platform/env/context` once; remove repeated casts and repeated event reads.

3. In [db/index.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/db/index.ts), remove redundant `async` from `initDb` and either:
   - switch from global `_db` service-locator to dependency injection, or
   - keep global but make initialization idempotent and explicit (single assignment guard).

4. Move `ensureRootCollectionForUser` out of generic [db/bootstrap.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/db/bootstrap.ts) into sync-specific server code (itÔÇÖs sync-domain bootstrapping, not generic DB infra).

5. Make `ensureRootCollectionForUser` race-safe in [db/bootstrap.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/db/bootstrap.ts): replace read-then-insert with `insert ... on conflict do nothing` + select (or equivalent upsert flow) to avoid concurrent duplicate-root errors.

6. Break monolithic [db/schema.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/db/schema.ts) into feature schema files (auth, billing, sync/core content) and re-export from one index; current file mixes unrelated domains and is hard to evolve safely.

7. In [llm.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/llm.ts), split `structuredLLMCall` into smaller helpers (`buildPrompt`, `parseJsonResponse`, `validateSchema`, `emitTrace`) to remove repeated trace payload construction and reduce branching complexity.

8. In [llm.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/server/llm.ts), remove redundant logging (`console.error` + trace for same failure), centralize default model/temperature constants, and collapse unused flexibility (JSON-only call path currently makes `text/plain` branch unnecessary unless you plan to expose it).
