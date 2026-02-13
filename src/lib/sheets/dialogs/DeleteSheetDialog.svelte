<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import type { Sheet } from "$lib/server/db/schema";

  const { sheet, isOpen, onOpenChange, onConfirm, onCancel } = $props<{
    sheet: Sheet;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
    onCancel: () => void;
  }>();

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
      <Dialog.Title>Delete Sheet</Dialog.Title>
      <Dialog.Description>
        Are you sure you want to delete "{sheet.name}"? This action cannot be
        undone.
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={handleCancel}>Cancel</Button>
      <Button variant="destructive" onclick={handleConfirm}>Delete</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
