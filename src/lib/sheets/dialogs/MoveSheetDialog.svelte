<script lang="ts">
  import * as Dialog from "@/components/ui/dialog";
  import * as Select from "@/components/ui/select";
  import { Button } from "@/components/ui/button";
  import type { Sheet, Collection } from "$lib/server/db/schema";
  import { updateSheet } from "../api.remote";
  import { toast } from "svelte-sonner";
  import { getCollections } from "@/collections/api.remote";

  const { sheet } = $props<{
    sheet: Sheet;
  }>();

  const collections = await getCollections();

  let dialogOpen = $state(false);
  let selectedCollectionId = $state<string | undefined>(undefined);

  let selectedCollectionName = $derived.by(() => {
    if (!selectedCollectionId) return "Select a collection";
    const found = collections.find(
      (c: Collection) => c.id === selectedCollectionId,
    );
    return found?.name ?? "Select a collection";
  });

  export function open(): void {
    selectedCollectionId = sheet.collectionId ?? undefined;
    dialogOpen = true;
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
      dialogOpen = false;
    } catch (error) {
      console.error("Error moving sheet:", error);
      toast("Error moving sheet");
    }
  }
</script>

<Dialog.Root bind:open={dialogOpen}>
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
      <Button variant="outline" onclick={() => (dialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={onMove} disabled={!selectedCollectionId}>Move</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
