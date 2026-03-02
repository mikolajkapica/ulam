1. Consolidate repeated problem-update queries into one helper in this feature (for example `updateProblemForUser(userId, id, patch)`), then reuse it in:
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:76),
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:93),
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:110),
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:127).

2. Split `extractProblemsForUser` into focused units: sheet ownership check, upload write, upload-record insert, state transition, extraction enqueue. The current function is doing too much orchestration in one block:
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:149).

3. Reorder extraction flow so sheet state is not set to `PROCESSING` before upload + DB insert success (or add compensation). Current order can leave stale state:
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:179).

4. Move grading heuristics out of `checkAnswerForUser` into a dedicated policy module (`isComplexStatement`, evidence checks, override decision), keeping service focused on I/O + LLM call:
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:264).

5. Move prompt/schema constants from service into feature-local contract/prompt files so `service.ts` is not carrying prompt-definition concerns:
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:14),
[service.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts:31).

6. Refactor extraction retry from recursive sheet-level retry to per-upload retry (`processSingleUploadExtraction(uploadId)`), with idempotency guard before inserts (at least by `sourceUploadId`) to prevent duplicate problems after partial success:
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:65),
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:220).

7. Fix misleading solving retry path: current `handleSolvingFailure` has retry/backoff shape but always ends in `FAILED`. Either implement real per-problem retries or remove retry logic entirely:
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:339).

8. Stop swallowing scheduler failures when enqueueing solving tasks; if scheduling fails, mark that problem `FAILED` (or persist a durable job) so problems do not remain `PENDING` while sheet is `READY`:
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:149).

9. Add guarded state transitions (`WHERE state='pending'` for solve start, `WHERE state='solving'` for solve finish) and clear stale error metadata on success:
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:248),
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:286).

10. Remove local duplication in `processing.ts` by extracting shared builders (`buildUploadWhere`, `buildProblemWhere`) and one `markProblemFailed` helper:
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:53),
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:190),
[processing.ts](/C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts:343).
