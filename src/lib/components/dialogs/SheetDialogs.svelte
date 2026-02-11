<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import * as Select from "$lib/components/ui/select/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import type { Sheet, Collection } from "@/db/schema";

  let {
    renameDialogOpen = $bindable(false),
    deleteDialogOpen = $bindable(false),
    moveToCollectionDialogOpen = $bindable(false),
    selectedSheet,
    newSheetName = $bindable(""),
    selectedCollectionIdForMove = $bindable(undefined),
    collections = [],
    onRename,
    onDelete,
    onMoveToCollection,
    getCollectionName,
  }: {
    renameDialogOpen?: boolean;
    deleteDialogOpen?: boolean;
    moveToCollectionDialogOpen?: boolean;
    selectedSheet: (Sheet & { problemCount: number }) | null;
    newSheetName?: string;
    selectedCollectionIdForMove?: string | undefined;
    collections?: (Collection & { sheetCount: number; problemCount: number })[];
    onRename: () => void;
    onDelete: () => void;
    onMoveToCollection: () => void;
    getCollectionName: (id: string | undefined) => string;
  } = $props();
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
        Are you sure you want to delete "{selectedSheet?.name}"? This action
        cannot be undone.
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
<Dialog.Root bind:open={moveToCollectionDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Move to Collection</Dialog.Title>
      <Dialog.Description>
        Choose a collection to move "{selectedSheet?.name}" into.
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4">
      <Select.Root type="single" bind:value={selectedCollectionIdForMove}>
        <Select.Trigger class="w-full">
          {getCollectionName(selectedCollectionIdForMove)}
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
      <Button
        variant="outline"
        onclick={() => (moveToCollectionDialogOpen = false)}
      >
        Cancel
      </Button>
      <Button
        onclick={onMoveToCollection}
        disabled={!selectedCollectionIdForMove}
      >
        Move
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
