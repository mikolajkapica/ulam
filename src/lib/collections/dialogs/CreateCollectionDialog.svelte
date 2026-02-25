<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import { Input } from "$lib/components/ui/input";
  import { Button } from "$lib/components/ui/button";

  const { isOpen, onOpenChange, onConfirm, onCancel } = $props<{
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: (name: string) => void;
    onCancel: () => void;
  }>();

  let newCollectionName = $state("");

  // Reset state when dialog opens
  $effect(() => {
    if (isOpen) {
      newCollectionName = "";
    }
  });

  function handleConfirm(): void {
    onConfirm(newCollectionName.trim());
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
      <Dialog.Title>New Collection</Dialog.Title>
      <Dialog.Description>
        Create a new collection to organize your sheets.
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4">
      <Input
        placeholder="Collection name"
        bind:value={newCollectionName}
        onkeydown={(e: KeyboardEvent) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleConfirm();
          }
        }}
      />
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={handleCancel}>Cancel</Button>
      <Button onclick={handleConfirm}>Create</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
