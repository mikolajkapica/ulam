<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import * as Select from "$lib/components/ui/select";
  import { Button } from "$lib/components/ui/button";
  import type { Sheet, Collection } from "$lib/server/db/schema";

  const { sheets, collections, isOpen, onOpenChange, onConfirm, onCancel } =
    $props<{
      sheets: Sheet[];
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

  const sheetCount = $derived(sheets.length);
  const firstSheet = $derived(sheets[0] ?? null);
  const isSingleSheet = $derived(sheetCount === 1);

  // Reset state when dialog opens
  $effect(() => {
    if (isOpen) {
      const firstCollectionId = sheets[0]?.collectionId;
      const sameSourceCollection = sheets.every(
        (sheet: Sheet) => sheet.collectionId === firstCollectionId,
      );
      selectedCollectionId = sameSourceCollection
        ? firstCollectionId ?? undefined
        : undefined;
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
        {#if isSingleSheet && firstSheet}
          Choose a collection to move "{firstSheet.name}" into.
        {:else}
          Choose a collection to move {sheetCount} sheets into.
        {/if}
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
