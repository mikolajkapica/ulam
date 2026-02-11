<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import * as Select from "$lib/components/ui/select";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import type { Sheet, Collection } from "$lib/server/db/schema";
  import { updateSheet, deleteSheet } from "./api.remote";
  import { toast } from "svelte-sonner";

  let {
    renameDialogOpen = $bindable(false),
    deleteDialogOpen = $bindable(false),
    moveDialogOpen = $bindable(false),
    sheet,
    collections,
  }: {
    renameDialogOpen?: boolean;
    deleteDialogOpen?: boolean;
    moveDialogOpen?: boolean;
    sheet: Sheet;
    collections: Collection[];
  } = $props();

  let newSheetName = $state("");
  $effect(() => {
    if (renameDialogOpen) {
      newSheetName = sheet.name;
    }
  });

  let selectedCollectionId: string | undefined = $state(undefined);
  const selectedCollectionName = $derived.by(() => {
    const collection = collections.find((c) => c.id === sheet.collectionId);
    return collection?.name;
  });
  $effect(() => {
    if (moveDialogOpen) {
      selectedCollectionId = sheet.collectionId ?? undefined;
    }
  });

  async function onRename(): Promise<void> {
    try {
      await updateSheet({
        id: sheet.id,
        oldCollectionId: sheet.collectionId,
        newName: newSheetName,
      });
      renameDialogOpen = false;
    } catch (error) {
      console.error("Error renaming sheet:", error);
      toast("Error renaming sheet");
    }
  }

  async function onDelete(): Promise<void> {
    try {
      await deleteSheet({
        id: sheet.id,
        collectionId: sheet.collectionId,
      });
      deleteDialogOpen = false;
    } catch (error) {
      console.error("Error deleting sheet:", error);
      toast("Error deleting sheet");
    }
  }

  async function onMove(): Promise<void> {
    if (!selectedCollectionId) {
      toast("Please select a collection to move the sheet into");
      return;
    }

    try {
      await updateSheet({
        id: sheet.id,
        oldCollectionId: sheet.collectionId,
        newCollectionId: selectedCollectionId,
      });
      moveDialogOpen = false;
    } catch (error) {
      console.error("Error moving sheet to collection:", error);
      toast("Error moving sheet to collection");
    }
  }
</script>

<!-- Rename Sheet Dialog -->
<Dialog.Root bind:open={renameDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Rename Sheet</Dialog.Title>
    </Dialog.Header>
    <div class="space-y-4">
      <Input
        placeholder="Sheet name"
        bind:value={newSheetName}
        onkeydown={(e: KeyboardEvent) => {
          if (e.key === "Enter") onRename();
        }}
      />
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (renameDialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={onRename}>Rename</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<!-- Delete Sheet Dialog -->
<Dialog.Root bind:open={deleteDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Delete Sheet</Dialog.Title>
      <Dialog.Description>
        Are you sure you want to delete "{sheet.name}"? This action cannot be
        undone.
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (deleteDialogOpen = false)}>
        Cancel
      </Button>
      <Button variant="destructive" onclick={onDelete}>Delete</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<!-- Move to Collection Dialog -->
<Dialog.Root bind:open={moveDialogOpen}>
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
      <Button variant="outline" onclick={() => (moveDialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={onMove} disabled={!selectedCollectionId}>Move</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
