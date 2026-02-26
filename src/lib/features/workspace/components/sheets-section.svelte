<script lang="ts">
  import SheetsGrid from "$lib/features/sheets/grid.svelte";
  import { FileText } from "@lucide/svelte";

  let { collectionPath, collectionId } = $props<{
    collectionPath: string;
    collectionId: string;
  }>();
</script>

<div>
  <div class="flex items-center gap-3 mb-4">
    <FileText class="w-5 h-5 text-muted-foreground" />
    <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
  </div>
  <SheetsGrid {collectionPath} {collectionId} />
</div>

