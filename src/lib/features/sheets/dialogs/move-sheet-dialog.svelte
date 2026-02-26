<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import * as Select from "$lib/components/ui/select";
  import { Button } from "$lib/components/ui/button";
  import type { Sheet, Collection } from "$lib/server/db/schema";

  const { sheet, collections, isOpen, onOpenChange, onConfirm, onCancel } =
    $props<{
      sheet: Sheet;
      collections: Collection[];
      isOpen: boolean;
      onOpenChange: (open: boolean) => void;
      onConfirm: (newCollectionId: string) => void;
      onCancel: () => void;
    }>();

  let selectedCollectionId = $state<string | undefined>(undefined);

  let selectedCollectionName = $derived.by(() => {
    if (!selectedCollectionId) return "Select a collection";
    const found = collections.find(
      (c: Collection) => c.id === selectedCollectionId,
    );
    return found?.name ?? "Select a collection";
  });

  // Reset state when dialog opens
  $effect(() => {
    if (isOpen) {
      selectedCollectionId = sheet.collectionId ?? undefined;
    }
  });

  function handleConfirm(): void {
    if (selectedCollectionId) {
      onConfirm(selectedCollectionId);
      onOpenChange(false);
    }
  }

  function handleCancel(): void {
    onCancel();
    onOpenChange(false);
  }
</script>

<Dialog.Root open={isOpen} {onOpenChange}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Move to Collection</Dialog.Title>
      <Dialog.Description>
        Choose a collection to move "{sheet.name}" into.
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4">
      <Select.Root type="single" bind:value={selectedCollectionId}>
        <Select.Trigger class="w-full">
          {selectedCollectionName}
        </Select.Trigger>
        <Select.Content>
          {#each collections as collection (collection.id)}
            <Select.Item value={collection.id} label={collection.name}>
              {collection.name}
            </Select.Item>
          {/each}
        </Select.Content>
      </Select.Root>
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={handleCancel}>Cancel</Button>
      <Button onclick={handleConfirm} disabled={!selectedCollectionId}
        >Move</Button
      >
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
