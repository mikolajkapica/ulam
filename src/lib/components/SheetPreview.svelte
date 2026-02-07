<script lang="ts">
  import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
  } from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import { AlertCircle } from "@lucide/svelte";

  let {
    open = $bindable(),
    sheetName = $bindable(),
    problems,
    isDuplicate = false,
    onConfirm,
    onCancel,
  } = $props<{
    open: boolean;
    sheetName: string;
    problems: Array<{ id: string; statement: string }>;
    isDuplicate?: boolean;
    onConfirm: () => void | Promise<void>;
    onCancel: () => void;
  }>();

  let isProcessing = $state(false);

  async function handleConfirm() {
    isProcessing = true;
    await onConfirm();
    isProcessing = false;
  }
</script>

<Dialog bind:open>
  <DialogContent class="max-w-2xl max-h-[80vh] flex flex-col">
    <DialogHeader>
      <DialogTitle>Preview Sheet</DialogTitle>
      <DialogDescription>
        Review the extracted problems and edit the sheet name before creating.
      </DialogDescription>
    </DialogHeader>

    <div class="flex flex-col gap-4 flex-1 min-h-0">
      <div class="space-y-2">
        <Label for="sheet-name">Sheet Name</Label>
        <Input
          id="sheet-name"
          bind:value={sheetName}
          placeholder="Enter sheet name"
          disabled={isProcessing}
        />
        {#if isDuplicate}
          <div
            class="flex gap-2 items-start p-3 bg-amber-50 border border-amber-200 rounded-md"
          >
            <AlertCircle class="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div class="text-sm text-amber-800">
              <p class="font-medium">This sheet name already exists</p>
              <p class="text-xs mt-1">
                Consider renaming it to avoid overwriting or confusion
              </p>
            </div>
          </div>
        {/if}
      </div>

      <div class="flex-1 min-h-0 flex flex-col gap-2">
        <Label>Problems ({problems.length})</Label>
        <ScrollArea class="flex-1 border rounded-md">
          <div class="divide-y">
            {#each problems as problem, index (problem.id)}
              <div class="p-4">
                <div class="text-xs font-medium text-muted-foreground mb-1">
                  Problem {index + 1}
                </div>
                <p class="text-sm">{problem.statement}</p>
              </div>
            {/each}
          </div>
        </ScrollArea>
      </div>
    </div>

    <DialogFooter>
      <Button variant="outline" onclick={onCancel} disabled={isProcessing}>
        Cancel
      </Button>
      <Button
        onclick={handleConfirm}
        disabled={isProcessing || !sheetName.trim()}
      >
        {isProcessing ? "Creating..." : "Create Sheet"}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
