<script lang="ts">
  import Card from "./Card.svelte";
  import { createCollection } from "./api.remote";
  import type { Collection } from "$lib/server/db/schema";
  import * as Dialog from "@/components/ui/dialog";
  import { Input } from "@/components/ui/input";
  import { Button } from "@/components/ui/button";

  const { collections } = $props<{
    collections: Collection[];
  }>();

  let createDialogOpen = $state(false);
  let newCollectionName = $state("");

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

<div
  class="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
>
  {#each collections as collection (collection.id)}
    <Card {collection} />
  {/each}
</div>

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
