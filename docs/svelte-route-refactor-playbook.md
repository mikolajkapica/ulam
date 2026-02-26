Refactor `<path-to-file>` using this Svelte route-orchestrator pattern:

- Keep `+page.svelte` responsible only for:
  - URL params / route guards
  - fetch/query + polling
  - API request handlers passed down as callbacks
  - top-level composition
- Move local behavior (`$state`, typing, debounce, button loading, local feedback) out of the route.
- Extract side-effect-heavy logic into `.svelte.ts` runes (reset-on-id-change, autosave, derived helpers).
- Component placement rules:
  - If a component is used only by one route, keep it under that route (e.g. `src/routes/.../components`) regardless of whether it is stateful or presentational.
  - Move a component to `src/lib/...` only when it is reused (or clearly intended to be reused) across multiple routes/features.
- Keep behavior unchanged.
- Return:
  - changed file list
  - brief responsibility split (route vs rune vs components)
  - any follow-up cleanup suggestions
