<script lang="ts">
  import type { Collection } from "$lib/server/db/schema";

  const { collection } = $props<{
    collection: Collection;
  }>();
</script>

<a href={`/c-${collection.slug}`} class="contents">
  {collection.name}
</a>
