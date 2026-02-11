<script lang="ts">
  import * as Dialog from "@/components/ui/dialog";
  import type { Sheet } from "$lib/server/db/schema";
  import { updateSheet } from "../api.remote";
  import { toast } from "svelte-sonner";
  import { Input } from "@/components/ui/input";
  import { Button } from "@/components/ui/button";

  const { sheet } = $props<{
    sheet: Sheet;
  }>();

  let dialogOpen = $state(false);
  let newSheetName = $derived(sheet.name);

  export function open(): void {
    newSheetName = sheet.name;
    dialogOpen = true;
  }

  async function onRename(): Promise<void> {
    try {
      await updateSheet({
        id: sheet.id,
        oldCollectionId: sheet.collectionId,
        newName: newSheetName.trim(),
      });
      dialogOpen = false;
    } catch (error) {
      console.error("Error renaming sheet:", error);
      toast("Error renaming sheet");
    }
  }
</script>

<Dialog.Root bind:open={dialogOpen}>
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
      <Button variant="outline" onclick={() => (dialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={onRename}>Rename</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
