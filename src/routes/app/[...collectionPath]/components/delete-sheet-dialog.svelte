<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import type { Sheet } from "$lib/server/db/schema";

  const { sheets, isOpen, onOpenChange, onConfirm, onCancel } = $props<{
    sheets: Sheet[];
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
    onCancel: () => void;
  }>();

  const sheetCount = $derived(sheets.length);
  const firstSheet = $derived(sheets[0] ?? null);
  const isSingleSheet = $derived(sheetCount === 1);

  function handleConfirm(): void {
    onConfirm();
    onOpenChange(false);
  }

  function handleCancel(): void {
    onCancel();
    onOpenChange(false);
  }
</script>

<Dialog.Root open={isOpen} {onOpenChange}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>{isSingleSheet ? "Delete Sheet" : "Delete Sheets"}</Dialog.Title>
      <Dialog.Description>
        {#if isSingleSheet && firstSheet}
          Are you sure you want to delete "{firstSheet.name}"? This action cannot
          be undone.
        {:else}
          Are you sure you want to delete {sheetCount} sheets? This action cannot
          be undone.
        {/if}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={handleCancel}>Cancel</Button>
      <Button variant="destructive" onclick={handleConfirm}>Delete</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
