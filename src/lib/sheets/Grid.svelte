<script lang="ts">
  import Card from "./Card.svelte";
  import type { Sheet, Collection } from "$lib/server/db/schema";

  let {
    sheets,
    collections,
    collectionSlug,
  }: {
    sheets: Sheet[];
    collections: Collection[];
    collectionSlug: string | null;
  } = $props();
</script>

<div
  class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
>
  {#each sheets as sheet (sheet.id)}
    <Card {sheet} {collectionSlug} {collections} />
  {/each}
</div>
