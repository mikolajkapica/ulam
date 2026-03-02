<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";

  const { description, isOpen, onOpenChange, onConfirm, onCancel, title } = $props<{
    description: string;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
    onCancel: () => void;
    title: string;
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
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Description>{description}</Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={handleCancel}>Cancel</Button>
      <Button variant="destructive" onclick={handleConfirm}>Delete</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
