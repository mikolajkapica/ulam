1. Consolidate ownership/state DB helpers into one place (currently duplicated across problems service + processing): [service.ts:41](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:41), [service.ts:116](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:116), [processing.ts:84](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:84), [processing.ts:28](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:28).

2. Extract a single “start extraction” path used by both upload + retry flows: [service.ts:182](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:182), [service.ts:236](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:236).

3. Replace duplicate extraction idempotency checks with one durable mechanism (status/transaction/upsert), since checks are repeated and still race-prone: [processing.ts:218](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:218), [processing.ts:181](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:181), [processing.ts:261](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:261).

4. Make problem solving claim atomic (single conditional transition) and only fail in-flight problems to avoid state clobbering: [processing.ts:394](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:394), [processing.ts:54](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:54).

5. Extract retry/backoff bookkeeping (`retryCount` set/reset + delay) into a helper to simplify control flow: [processing.ts:268](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:268).

6. Collapse thin problem patch wrappers into one typed patch API (keep only specific normalization logic like drawing height): [service.ts:129](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:129), [service.ts:141](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:141), [service.ts:153](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:153), [service.ts:165](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:165).

7. Split `service.ts` by responsibility (`extraction` vs `answer-check`) and remove redundant cast in grading path: [service.ts:182](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:182), [service.ts:265](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:265), [service.ts:310](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:310).

8. Remove repeated command context setup in remote API handlers via a shared helper: [api.remote.ts:34](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts:34), [api.remote.ts:87](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts:87).

No `.svelte`/`.svelte.ts` files are in this area, so `svelte-code-writer` was not needed.
