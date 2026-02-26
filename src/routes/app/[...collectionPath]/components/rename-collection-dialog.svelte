<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import type { Collection } from "$lib/server/db/schema";
  import { Input } from "$lib/components/ui/input";
  import { Button } from "$lib/components/ui/button";

  const { collection, isOpen, onOpenChange, onConfirm, onCancel } = $props<{
    collection: Collection;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: (newName: string) => void;
    onCancel: () => void;
  }>();

  let newCollectionName = $state("");

  // Reset state when dialog opens
  $effect(() => {
    if (isOpen) {
      newCollectionName = collection.name;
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
      <Dialog.Title>Rename Collection</Dialog.Title>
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
      <Button onclick={handleConfirm}>Rename</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
