<script lang="ts">
  import * as Dialog from "@/components/ui/dialog";
  import { Input } from "@/components/ui/input";
  import { Button } from "@/components/ui/button";
  import { createCollection } from "$lib/collections/api.remote";
  import { toast } from "svelte-sonner";

  const { collectionPath } = $props<{
    collectionPath: string;
  }>();

  let dialogOpen = $state(false);
  let newCollectionName = $state("");

  export function open(): void {
    newCollectionName = "";
    dialogOpen = true;
  }

  async function onCreate(): Promise<void> {
    try {
      await createCollection({
        name: newCollectionName.trim(),
        parentPath: collectionPath,
        colorHue: Math.floor(Math.random() * 360),
        createdAt: Date.now(),
      });
      dialogOpen = false;
    } catch (error) {
      console.error("Error creating collection:", error);
      toast("Error creating collection");
    }
  }
</script>

<Dialog.Root bind:open={dialogOpen}>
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
      <Button variant="outline" onclick={() => (dialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={onCreate}>Create</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
