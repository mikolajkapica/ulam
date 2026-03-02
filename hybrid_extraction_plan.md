# Plan: Hybrid Extraction, Stable Ordering, and Structured Subtasks

## Goal
Implement extraction so each `Zad. N` is always stored as one problem with internal subparts, preserve shared context (intro/outro), retain visual references, and guarantee display order matches source document order.

## Scope (this iteration)
1. Add backend data model support for structured task metadata:
- stable order index
- exercise identifier
- shared context (before/after subparts)
- subtask list
- visual/image references
2. Upgrade LLM extraction prompt + schema to force grouped output per numbered exercise.
3. Add server-side normalization/guardrails to reduce accidental splitting.
4. Persist deterministic `orderIndex` and use it in client-side grouping/sorting.
5. Keep compatibility with current UI by still generating `statement` text for rendering.

## Constraints and assumptions
- We keep current solving flow (`statement` -> solver) unchanged for now.
- We do not implement PDF crop rendering in this pass; instead we store visual references and source upload linkage for UI follow-up.
- Existing records must remain readable.

## Implementation steps
1. **DB + schema changes**
- Add columns to `problems`:
  - `orderIndex` (int, not null, default 0)
  - `exerciseKey` (text, nullable)
  - `statementStructure` (json text, nullable)
- Add migration SQL and drizzle schema updates.

2. **Extraction contract updates**
- Update extraction prompt to require:
  - one item per numbered exercise
  - `exerciseKey`
  - `sharedIntro`, `subparts[]`, `sharedOutro`
  - `visualReferences[]`
  - strict source order
- Update validation schema in processing.

3. **Normalization logic**
- Build final `statement` from structured fields.
- Merge accidental duplicates by `exerciseKey` (if model still splits).
- Assign stable `orderIndex` sequentially per upload in extracted order.

4. **Insert + sync propagation**
- Save new columns in `insertExtractedProblems`.
- Update Replicache record schema/types (`mutators.ts`, snapshot mapping).
- Keep backward compatibility for missing optional fields.

5. **Sorting fix**
- Replace `createdAt`-based ordering in sheet problem selectors with `orderIndex` primary sort, `createdAt` fallback.

6. **Validation**
- Run typecheck/lint for touched code.
- Smoke-check key flows compile-time.

## Follow-up (next iteration)
1. Hybrid UI view in problem page:
- task statement + structured subtask navigator
- raw source preview (`/raw/[uploadId]`)
- visual reference chips
2. Optional PDF page-crop generation pipeline.
