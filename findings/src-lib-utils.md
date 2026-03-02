1. In [`index.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/index.ts#L1), split exports by runtime (`shared` vs `client`) so server-safe imports donÔÇÖt pull in client-only modules like [`remote-action.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/remote-action.ts#L1).

2. Move [`polling.svelte.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/polling.svelte.ts#L3) out of generic `utils` into a feature/client location (it is sync-specific in practice), and keep `utils` focused on cross-feature pure helpers.

3. Refactor [`polling.svelte.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/polling.svelte.ts#L55) to remove async start/stop race (`result.then(...)` without staleness guard) and centralize poll gating (currently duplicated in both `$effect` and `runRefresh`).

4. In [`colors.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/colors.ts#L1), remove duplicated color-conversion logic by making `hueToHex` a thin wrapper over `hslToHex(h, 100, 50)` (single source of truth).

5. In [`types.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/types.ts#L1), replace repetitive conditional aliases with a single distributive omit helper; keep `WithoutChild/WithoutChildren/WithoutChildrenOrChild` as thin aliases.

6. In [`markdown.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/markdown.ts#L15), simplify the render pipeline by removing redundant preprocessing passes (`normalizeDisplayMath` + `renderDisplayMath` overlap), and isolate cache behavior into a small helper for clearer responsibilities.

7. In [`base64.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/utils/base64.ts#L1), separate browser-only `fileToBase64` from byte/base64 transforms, and harden data-url parsing (`split(",")[1]` assumption) to avoid silent malformed input handling.
