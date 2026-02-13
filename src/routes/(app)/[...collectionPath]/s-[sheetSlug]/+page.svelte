<script lang="ts">
  import { page } from "$app/state";
  import { getSheetByPath } from "@/collections/api.remote";

  const { collectionPath = "", sheetSlug } = page.params;
  if (!sheetSlug) {
    throw new Error("Missing sheetSlug in URL parameters");
  }

  const sheet = $derived(await getSheetByPath({ collectionPath, sheetSlug }));
</script>

<div class="h-full flex items-center justify-center">
  <h1 class="text-2xl font-bold text-muted flex items-center">
    {sheet.name}
  </h1>
</div>
