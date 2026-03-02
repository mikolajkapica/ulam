Scope: [src/lib/domain.ts](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/domain.ts)

1. Replace repeated enum boilerplate (`CONST`, `type`, `*_VALUES`) with one helper like `defineStringEnum(...)` that returns `values`, `set`, and optional `isX` guard.
2. Refactor `parseSubmissionMode` to use a generic enum guard (`isSubmissionMode`) instead of `raw === DRAW`, so new modes don’t require parser rewrites.
3. Move `parseSubmissionMode` out of global `domain.ts` into a problem-submission shared module (it is feature-specific, not global domain state).
4. Move `isProblemInFlight` and `PROBLEM_IN_FLIGHT_STATES` into a problems-specific shared file (or `features/problems/shared/state.ts`) to keep `domain.ts` as pure constants/types.
5. Split `domain.ts` by bounded context (`settings-modes`, `problem-state`, `sheet-state`, `submission-mode`) and re-export via a barrel to reduce coupling and import churn.
6. Add focused tests for enum parsing/guards and `isProblemInFlight` behavior after extraction (null/undefined/invalid value cases).
