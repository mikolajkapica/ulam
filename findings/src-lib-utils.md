1. Collapse redundant barrel layers in [`index.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/index.ts:1), [`shared.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/shared.ts:1), and [`client.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/client.ts:1). `client.ts` appears unused, and `shared.ts` is only re-export glue.

2. Remove the pass-through module [`polling.svelte.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/polling.svelte.ts:1) (single re-export) by importing directly from [`features/sync/client/polling.svelte.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/features/sync/client/polling.svelte.ts:3), or move the real implementation into `utils` if you want `utils` to be the canonical boundary.

3. Split concerns in [`remote-action.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/remote-action.ts:1): keep action orchestration separate from toast loading (`getToastApi`). This simplifies testing and makes the runner reusable without UI side effects.

4. Move markdown rendering from generic `utils` into a dedicated markdown module (currently [`markdown.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/markdown.ts:1)) since it is stateful (global cache) and domain-heavy (KaTeX + masking). Keep only small pure helpers in `utils`.

5. Refactor markdown cache behavior in [`markdown.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/markdown.ts:12) to an explicit LRU/size-bytes strategy (or disable/limit on server render paths) to avoid long-lived process cache of user content.

6. Deduplicate `hslToHex` logic by replacing the local copy in [`handwriting-input.svelte`](/mnt/c/Users/mkapica/Desktop/ulam/src/routes/app/[...collectionPath]/s-[sheetSlug]/p-[problemId]/components/handwriting-input.svelte:36) with [`utils/colors.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/colors.ts:5), optionally adding a shared `buildColorGrid` helper.

7. Clarify runtime boundaries in base64 helpers: keep browser-only file conversion in [`base64-browser.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/base64-browser.ts:3), and make server/client-safe encode/decode entry points explicit instead of relying on globals in [`base64.ts`](/mnt/c/Users/mkapica/Desktop/ulam/src/lib/utils/base64.ts:10).
