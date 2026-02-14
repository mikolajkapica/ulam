<script lang="ts">
  import { page } from "$app/state";
  import { getSheetByPath } from "@/collections/api.remote";
  import { retryExtraction } from "@/sheets/api.remote";
  import { usePollingRefresh } from "@/utils/polling.svelte";
  import AnimatedEllipsis from "@/components/AnimatedEllipsis.svelte";
  import { Button } from "$lib/components/ui/button";
  import { RotateCcw } from "@lucide/svelte";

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
  <div class="flex flex-col items-center gap-1">
    <h1 class="text-2xl font-bold text-muted">{sheet.name}</h1>
    <p class="text-sm text-muted">
      {sheet.problemCount}
      {sheet.problemCount === 1 ? "problem" : "problems"}
    </p>
  </div>
  {#if sheet.state === "processing"}
    <p class="text-muted">
      Extracting problems<AnimatedEllipsis />
    </p>
  {:else if sheet.state === "failed"}
    <p class="text-sm text-destructive">
      {sheet.errorMessage || "Failed to extract problems"}
    </p>
    <Button
      variant="outline"
      size="sm"
      onclick={async () => {
        await retryExtraction({ sheetId: sheet.id });
        getSheetByPath({ collectionPath, sheetSlug }).refresh();
      }}
    >
      <RotateCcw class="h-4 w-4 mr-2" />
      Retry
    </Button>
  {/if}
</div>
