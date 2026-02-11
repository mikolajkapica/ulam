<script lang="ts">
  import * as Dialog from "@/components/ui/dialog";
  import { Input } from "@/components/ui/input";
  import { Button } from "@/components/ui/button";
  import { createCollection } from "$lib/collections/api.remote";

  let createDialogOpen = $state(false);
  let newCollectionName = $state("");

  export function open(): void {
    createDialogOpen = true;
  }

  async function onCreate(): Promise<void> {
    try {
      await createCollection({
        name: newCollectionName.trim(),
        colorHue: Math.floor(Math.random() * 360),
        createdAt: Date.now(),
      });
      createDialogOpen = false;
    } catch (error) {
      console.error("Error creating collection:", error);
      alert("Failed to create collection");
      throw error;
    }
  }
</script>

<Dialog.Root bind:open={createDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>New Collection</Dialog.Title>
      <Dialog.Description>
        Create a new collection to organize your sheets.
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4">
      <Input
        placeholder="Collection name"
        bind:value={newCollectionName}
        onkeydown={(e: KeyboardEvent) => {
          if (e.key === "Enter") onCreate();
        }}
      />
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (createDialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={onCreate}>Create</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
