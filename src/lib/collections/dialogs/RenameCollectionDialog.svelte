<script lang="ts">
  import * as Dialog from "@/components/ui/dialog";
  import type { Collection } from "$lib/server/db/schema";
  import { updateCollection } from "../api.remote";
  import { toast } from "svelte-sonner";
  import { Input } from "@/components/ui/input";
  import { Button } from "@/components/ui/button";

  const { collection } = $props<{
    collection: Collection;
  }>();

  let dialogOpen = $state(false);
  let newCollectionName = $derived(collection.name);

  export function open(): void {
    newCollectionName = collection.name;
    dialogOpen = true;
  }

  async function onRename(): Promise<void> {
    try {
      await updateCollection({
        id: collection.id,
        newName: newCollectionName.trim(),
      });
      dialogOpen = false;
    } catch (error) {
      console.error("Error renaming collection:", error);
      toast("Error renaming collection");
    }
  }
</script>

<Dialog.Root bind:open={dialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Rename Collection</Dialog.Title>
    </Dialog.Header>
    <div class="space-y-4">
      <Input
        placeholder="Collection name"
        bind:value={newCollectionName}
        onkeydown={(e: KeyboardEvent) => {
          if (e.key === "Enter") onRename();
        }}
      />
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (dialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={onRename}>Rename</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
