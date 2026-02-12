# Svelte 5 Reactivity Bug Report

## Problem Summary

When navigating client-side between pages using the same route file, reactive expressions referencing the same data behave inconsistently - some update correctly while others don't. A full page reload fixes the issue.

## Environment

- Svelte: 5.45.6
- SvelteKit: 2.49.1
- @sveltejs/vite-plugin-svelte: 6.2.1

## Code Structure

### Route File: `src/routes/c-[collectionSlug]/+page.svelte`

```svelte
<script lang="ts">
  import CollectionView from "$lib/collections/CollectionView.svelte";
  import type { Collection, Sheet } from "@/server/db/schema";

  let { data } = $props<{
    collections: Collection[];
    collection?: Collection | null;
    sheets: Sheet[];
    collectionSlug?: string;
  }>();
</script>

<CollectionView {data} />
```

### Component: `src/lib/collections/CollectionView.svelte`

```svelte
<script lang="ts">
  import Grid from "$lib/sheets/Grid.svelte";
  import { getCollections } from "$lib/collections/api.remote";
  import { getSheetsByCollectionId } from "$lib/sheets/api.remote";
  import { ChevronLeft } from "@lucide/svelte";
  import { textBookColors } from "@/collections/utils";
  import DropZone from "@/components/DropZone.svelte";
  import { handleUpload } from "@/sheets/upload";
  import type { Collection, Sheet } from "$lib/server/db/schema";

  interface Props {
    collections: Collection[];
    collection: Collection;
    sheets: Sheet[];
    collectionSlug?: string;
  }

  let { data }: { data: Props } = $props();

  const collectionsQuery = getCollections();
  const collections = $derived(collectionsQuery.current ?? data.collections);
  const collection = $derived(
    collections.find((c) => c.slug === data.collectionSlug) ?? data.collection,
  );
  const sheetsQuery = $derived(
    collection ? getSheetsByCollectionId(collection.id) : null,
  );
  const sheets = $derived(sheetsQuery?.current ?? data.sheets);

  const colors = $derived(textBookColors(collection?.colorHue ?? 0));
</script>

<!-- Line 33: This expression works -->
{data.collection?.name}

<DropZone onUpload={handleUpload} class="relative min-h-screen">
  <!-- Line 36: Color bar background (works) -->
  <div class="h-1 w-screen" style="background-color: {colors.line}"></div>

  <div class="mx-auto px-4 my-8 max-w-7xl space-y-6">
    <div class="flex items-center gap-3">
      <a href="/" class="...">
        <ChevronLeft class="w-5 h-5" />
      </a>
      <div>
        <!-- Line 50: IDENTICAL expression - renders EMPTY during client-side navigation -->
        <h1 class="text-2xl font-bold tracking-tight">
          {data.collection?.name}
        </h1>
        <!-- Line 53: Shows "0 sheets" instead of "1 sheet" during client-side navigation -->
        <p class="text-sm text-muted-foreground">
          {sheets.length ?? 0} sheet{sheets.length !== 1 ? "s" : ""}
        </p>
      </div>
    </div>

    {#if sheets}
      <Grid
        {sheets}
        collections={collectionsQuery.current ?? collections}
        collectionSlug={collection?.slug ?? null}
      />
    {/if}
  </div>
</DropZone>
```

### Server Load: `src/routes/c-[collectionSlug]/+page.server.ts`

```typescript
import {
  getCollections,
  getCollectionBySlug,
} from "$lib/collections/api.remote";
import { getSheetsByCollectionId } from "$lib/sheets/api.remote";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  const collectionSlug = params.collectionSlug;

  const [collections, collection] = await Promise.all([
    getCollections(),
    getCollectionBySlug(collectionSlug),
  ]);

  const sheets = collection ? await getSheetsByCollectionId(collection.id) : [];

  return { collections, collection, sheets, collectionSlug };
};
```

## Reproduction Steps

1. Start on `/c-fds` (a collection with 0 sheets)
2. Navigate to `/c-dfsf23fsd423253` (a collection with 1 sheet named "dfsf23fsd423253")
3. **Bug**:
   - Line 33 `{data.collection?.name}` renders: "dfsf23fsd423253" ✓
   - Line 50 `{data.collection?.name}` renders: **EMPTY** ✗
   - Line 53 `{sheets.length}` shows: "0 sheets" instead of "1 sheet" ✗

4. **Full page reload** on `/c-dfsf23fsd423253`:
   - Line 33: "dfsf23fsd423253" ✓
   - Line 50: "dfsf23fsd423253" ✓
   - Line 53: "1 sheet" ✓

## Expected Behavior

All three expressions should render consistently, updating correctly during client-side navigation.

## Actual Behavior

Identical reactive expressions in different locations behave differently during client-side navigation:

- Line 33 (outside DropZone): Updates correctly
- Line 50 (inside h1): Renders empty
- Line 53 (derived sheets): Shows stale data

## Questions

1. Why does the same `{data.collection?.name}` expression work on line 33 but fail on line 50?
2. Why does the derived `sheets` value not update during client-side navigation?
3. Is this a Svelte 5 reactivity bug or a SvelteKit data loading issue?
4. Are there known issues with `$props()` not triggering updates in child components during client-side navigation?

## Attempted Fixes

- Wrapped component in `{#key data.collection?.id}` - **did not help**
- Verified server load function returns correct data - **works on full reload**
- Checked for client-side caching - **no obvious cache issues**

## Additional Context

- Uses SvelteKit's `query()` from `$app/server` for data fetching
- The `$derived()` values for `collection` and `sheets` don't seem to update during navigation
- Full page reload always works correctly, confirming server-side data is correct
