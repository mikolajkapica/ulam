<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import type { Sheet } from "$lib/server/db/schema";
  import { deleteSheet } from "../api.remote";
  import { toast } from "svelte-sonner";

  const { sheet } = $props<{
    sheet: Sheet;
  }>();

  let dialogOpen = $state(false);

  export function open(): void {
    dialogOpen = true;
  }

  async function onDelete(): Promise<void> {
    try {
      await deleteSheet({
        id: sheet.id,
        collectionId: sheet.collectionId,
      });
      dialogOpen = false;
    } catch (error) {
      console.error("Error deleting sheet:", error);
      toast("Error deleting sheet");
    }
  }
</script>

<Dialog.Root bind:open={dialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Delete Sheet</Dialog.Title>
      <Dialog.Description>
        Are you sure you want to delete "{sheet.name}"? This action cannot be
        undone.
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (dialogOpen = false)}>
        Cancel
      </Button>
      <Button variant="destructive" onclick={onDelete}>Delete</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
