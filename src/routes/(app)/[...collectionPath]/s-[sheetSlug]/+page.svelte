<script lang="ts">
  import { page } from "$app/state";
  import { getSheetByPath } from "@/collections/api.remote";
  import { usePollingRefresh } from "@/utils/polling.svelte";
  import AnimatedEllipsis from "@/components/AnimatedEllipsis.svelte";

  const { collectionPath = "", sheetSlug } = page.params;
  if (!sheetSlug) {
    throw new Error("Missing sheetSlug in URL parameters");
  }

  const sheet = $derived(await getSheetByPath({ collectionPath, sheetSlug }));

  usePollingRefresh({
    shouldPoll: () => sheet.state === "processing",
    refresh: () => getSheetByPath({ collectionPath, sheetSlug }).refresh(),
  });
</script>

<div class="h-full flex flex-col items-center justify-center gap-4">
  <h1 class="text-2xl font-bold text-muted flex items-center gap-2">
    {sheet.name}
  </h1>
  {#if sheet.state === "processing"}
    <p class="text-muted">
      Extracting problems<AnimatedEllipsis />
    </p>
  {:else if sheet.state === "failed"}
    <p class="text-sm text-destructive">
      {sheet.errorMessage || "Failed to extract problems"}
    </p>
  {/if}
</div>
