# Feature-Driven Refactor Plan (No Context Files, Route-Specific Polling)

## Goals

- Co-locate single-route code under `src/routes/**`.
- Keep cross-route domain logic in `src/lib/features/**`.
- Keep generic/headless UI in `src/lib/ui/**`.
- Keep domain-agnostic helpers in `src/lib/utils/**`.
- Poll only data owned by the active route component.
- Keep server-only logic under `src/lib/server/**` or `+server.ts`.

## Target Structure

```text
src/
  routes/
    app/
      +page.svelte
      runes/useAppHomePageState.svelte.ts

      [...collectionPath]/
        +page.svelte
        runes/useCollectionPageState.svelte.ts

        s-[sheetSlug]/
          +layout.svelte
          runes/useSheetLayoutState.svelte.ts
          components/ProblemListItem.svelte
          +page.svelte
          runes/useSheetPageState.svelte.ts
          components/SheetHeader.svelte
          components/SheetNameEditor.svelte
          components/SheetUploadsSection.svelte
          raw/[fileName]/+server.ts

          p-[problemId]/
            +page.svelte
            runes/useProblemPageState.svelte.ts
            components/ProblemStatement.svelte
            components/ProblemInput.svelte
            components/ProblemSubmission.svelte
            components/ProblemStatus.svelte
            components/ProblemHints.svelte
            components/TextareaWithLineNumbers.svelte
            components/handwriting/HandwritingInput.svelte
            components/handwriting/strokeUtils.ts
            components/handwriting/types.ts
            components/handwriting/ColorPicker.svelte

    auth/
      +page.svelte
      runes/useAuthPageState.svelte.ts
      components/OAuthProviders.svelte

  lib/
    features/
      app/remote.ts
      workspace/components/AppUserHeader.svelte
      workspace/components/CollectionsSection.svelte
      workspace/components/SheetsSection.svelte
      collections/remote.ts
      collections/model.ts
      collections/types.ts
      collections/components/*
      sheets/remote.ts
      sheets/services/uploadSheetFiles.ts
      sheets/types.ts
      sheets/components/*
      problems/remote.ts
      problems/runes/useProblemDraft.svelte.ts
      problems/model/{drawing.ts,submission.ts,feedback.ts}
      problems/types.ts
      settings/remote.ts
      settings/runes/useSettingsUpdates.svelte.ts
      billing/remote.ts
      account/components/UserMenu.svelte
      auth/client.ts

    ui/
      primitives/*           (current lib/components/ui/*)
      ClientOnly.svelte
      DropZone.svelte
      GridBackground.svelte
      AnimatedEllipsis.svelte
      HueSlider.svelte

    utils/
      cn.ts
      markdown.ts
      path.ts
      polling.svelte.ts
      remote-action.ts
      colors.ts
      types.ts

    server/
      auth/initializer.ts
      features/app/service.ts
      features/collections/service.ts
      features/sheets/service.ts
      features/problems/service.ts
      features/settings/service.ts
      features/billing/service.ts
      features/stripe/service.ts
      db/*
      context.ts
      llm.ts
      processing.ts
      stripe/*
```

## Polling Ownership

- `s-[sheetSlug]/+layout.svelte`: poll only sheet meta + problem list.
- `s-[sheetSlug]/+page.svelte`: poll only uploads for the files panel.
- `p-[problemId]/+page.svelte`: poll only selected problem data.
- Remove duplicate sheet polling across parent/child routes.

## Execution Order

1. Create target folders and move route-only files first.
2. Extract route runes from bloated route files.
3. Enforce route-owned polling only.
4. Move domain folders into `src/lib/features/**`.
5. Split feature remote wrappers from server-only services.
6. Move auth initializer under `src/lib/server/auth`.
7. Move generic primitives under `src/lib/ui`.
8. Remove compatibility paths after imports are fully migrated.
9. Validate with `bun run check` and `bun run lint`.
