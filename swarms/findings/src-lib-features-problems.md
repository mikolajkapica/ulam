Scanned `.\src\lib\features\problems` only (6 TS files).  
Pattern result: no `api.post`, no UI hook/subscription code, no explicit version/revision fields in this folder.

1. Data models currently being synced
- `schema.problems`  
  Writes at [service.ts#L19](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L19), [service.ts#L129](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L129), [processing.ts#L170](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L170), [processing.ts#L394](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L394).  
  Fields touched include `userSolution`, `userDrawing`, `lastInputMode`, `drawingBoardHeight`, `state`, `errorMessage`, `agentSolution`, `hintSteps`, `sourceUploadId`.
- `schema.uploads`  
  Writes at [service.ts#L95](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L95), [processing.ts#L102](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L102).  
  Fields touched include `retryCount`, `createdAt`, file metadata.
- `schema.sheets`  
  Writes at [service.ts#L116](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L116), [processing.ts#L84](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L84).  
  Fields touched include `state`, `errorMessage`.
- R2 object storage (`uploads.put`) is also part of the flow at [service.ts#L82](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L82) but is not DB-synced via hooks in this folder.

2. Every Mutation/Action in this folder
- Command actions (remote entrypoints): `extractProblems`, `checkAnswer`, `retryUploadExtraction` at [api.remote.ts#L17](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts#L17), [api.remote.ts#L53](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts#L53), [api.remote.ts#L81](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/api.remote.ts#L81).
- User-facing mutation functions: `updateProblemUserSolutionForUser`, `updateProblemUserDrawingForUser`, `updateProblemInputModeForUser`, `updateProblemDrawingBoardHeightForUser`, `extractProblemsForUser`, `retryUploadExtractionForUser` at [service.ts#L129](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L129), [service.ts#L141](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L141), [service.ts#L153](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L153), [service.ts#L165](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L165), [service.ts#L182](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L182), [service.ts#L236](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L236).
- Background/state-machine actions: `processSheetExtraction`, `processSingleUploadExtraction`, `insertExtractedProblems`, `processProblemSolving`, `markProblemFailed`, `setUploadRetryCount`, `setSheetState` at [processing.ts#L343](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L343), [processing.ts#L261](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L261), [processing.ts#L170](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L170), [processing.ts#L394](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L394), [processing.ts#L54](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L54), [processing.ts#L102](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L102), [processing.ts#L84](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/processing.ts#L84).
- Non-persistent action: `checkAnswerForUser` (LLM evaluation, no DB write) at [service.ts#L265](C:/Users/mkapica/Desktop/ulam/src/lib/features/problems/server/service.ts#L265).

3. How UI subscribes to these changes
- No UI subscription mechanism is implemented in this folder.
- No `.svelte` files, no `subscribe`/hook/live-query pattern, no `api.post` calls in this path.
- This folder is server command + DB mutation logic; UI observation of changes is handled outside this folder (or via re-fetch/reload behavior not defined here).

4. Replicache Migration Target (for this folder)
- Replicate records for `problems`, `uploads`, `sheets` keyed by `userId` + entity ID.
- Convert user-originated writes into mutators:
  - `updateProblemUserSolutionForUser`
  - `updateProblemUserDrawingForUser`
  - `updateProblemInputModeForUser`
  - `updateProblemDrawingBoardHeightForUser`
  - `extractProblemsForUser` (enqueue upload + set sheet processing)
  - `retryUploadExtractionForUser`
- Keep server-only jobs (`processSheetExtraction`, `processProblemSolving`) as backend processors that emit canonical row updates.
- Pull/subscription shape should include state-machine fields now used for progress/error UI: `state`, `errorMessage`, `retryCount`, plus problem solution fields.
- Add explicit replication metadata (`updatedAt`/`version`) during migration; none exists in this folder today.
