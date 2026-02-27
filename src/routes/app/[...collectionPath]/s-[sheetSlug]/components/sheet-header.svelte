<script lang="ts">
  import { Spinner } from "$lib/components/ui/spinner";
  import { Button } from "$lib/components/ui/button";
  import { RotateCcw } from "@lucide/svelte";
  import {
    SHEET_STATE,
    type SheetState,
  } from "$lib/features/sheets/sheet-state";
  import SheetNameEditor from "./sheet-name-editor.svelte";

  type SheetHeaderModel = {
    id: string;
    name: string;
    state: SheetState;
    errorMessage: string | null;
    problemCount: number;
  };

  let {
    sheet,
    onRename,
    onRetryExtraction,
  }: {
    sheet: SheetHeaderModel;
    onRename: (newName: string) => boolean | Promise<boolean>;
    onRetryExtraction: () => void | Promise<void>;
  } = $props();
</script>

<header class="flex flex-col md:flex-row md:items-end justify-between gap-6">
  <div class="space-y-1.5 w-full md:w-auto">
    <SheetNameEditor sheetId={sheet.id} sheetName={sheet.name} {onRename} />

    <div class="flex items-center text-sm text-muted-foreground font-medium">
      {#if sheet.state === SHEET_STATE.READY}
        <span
          class="bg-secondary/50 px-2 py-0.5 rounded text-secondary-foreground text-xs uppercase tracking-wide"
        >
          {sheet.problemCount}
          {sheet.problemCount === 1 ? "problem" : "problems"}
        </span>
      {:else if sheet.state === SHEET_STATE.PROCESSING}
        <span
          class="flex items-center gap-1 bg-muted px-2 py-0.5 rounded text-xs uppercase tracking-wide"
        >
          Extracting
          <Spinner class="size-3.5" />
        </span>
      {:else if sheet.state === SHEET_STATE.FAILED}
        <div class="flex items-center gap-3 text-destructive">
          <span class="text-xs uppercase tracking-wide font-bold">
            {sheet.errorMessage || "Extraction failed"}
          </span>
          <Button
            variant="outline"
            size="sm"
            class="h-7 px-2 text-xs rounded-md"
            onclick={onRetryExtraction}
          >
            <RotateCcw class="h-3 w-3 mr-1.5" />
            Retry
          </Button>
        </div>
      {/if}
    </div>
  </div>
</header>


