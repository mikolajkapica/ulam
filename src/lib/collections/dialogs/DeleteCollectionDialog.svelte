<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import type { Collection } from "$lib/server/db/schema";
  import { deleteCollection } from "$lib/collections/api.remote";
  import { toast } from "svelte-sonner";

  const { collection } = $props<{
    collection: Collection;
  }>();

  let deleteDialogOpen = $state(false);

  export function open(): void {
    deleteDialogOpen = true;
  }

  async function onDelete(): Promise<void> {
    try {
      await deleteCollection({
        path: collection.path,
        id: collection.id,
      });
      deleteDialogOpen = false;
    } catch (error) {
      console.error("Error deleting collection:", error);
      toast("Error deleting collection");
    }
  }
</script>

<Dialog.Root bind:open={deleteDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Delete Collection</Dialog.Title>
      <Dialog.Description>
        Are you sure you want to delete "{collection.name}"? This will also
        delete all sheets inside. This action cannot be undone.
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
