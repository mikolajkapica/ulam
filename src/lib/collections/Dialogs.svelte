<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import HueSlider from "$lib/components/HueSlider.svelte";
  import { hueToHex } from "$lib/utils";
  import type { Collection } from "@/server/db/schema";
  import { deleteCollection, updateCollection } from "./api.remote";
  import { toast } from "svelte-sonner";

  let {
    renameDialogOpen = $bindable(false),
    deleteDialogOpen = $bindable(false),
    changeColorDialogOpen = $bindable(false),
    collection,
  }: {
    renameDialogOpen?: boolean;
    deleteDialogOpen?: boolean;
    changeColorDialogOpen?: boolean;
    collection: Collection;
  } = $props();

  let newCollectionName = $state("");
  $effect(() => {
    if (renameDialogOpen) {
      newCollectionName = collection.name;
    }
  });

  let newColorHue = $derived.by(() => collection.colorHue);
  $effect(() => {
    if (changeColorDialogOpen) {
      newColorHue = collection.colorHue;
    }
  });

  async function onRename(): Promise<void> {
    try {
      await updateCollection({
        id: collection.id,
        newName: newCollectionName.trim(),
      });
      renameDialogOpen = false;
    } catch (error) {
      console.error("Error renaming collection:", error);
      toast("Error renaming collection");
    }
  }

  async function onDelete(): Promise<void> {
    try {
      await deleteCollection({
        id: collection.id,
      });
      deleteDialogOpen = false;
    } catch (error) {
      console.error("Error deleting collection:", error);
      toast("Error deleting collection");
    }
  }

  async function onChangeColor(): Promise<void> {
    try {
      await updateCollection({
        id: collection.id,
        newColorHue,
      });
      changeColorDialogOpen = false;
    } catch (error) {
      console.error("Error changing collection color:", error);
      toast("Error changing collection color");
    }
  }
</script>

<!-- Rename Collection Dialog -->
<Dialog.Root bind:open={renameDialogOpen}>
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
      <Button variant="outline" onclick={() => (renameDialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={onRename}>Rename</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<!-- Delete Collection Dialog -->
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

<!-- Change Collection Color Dialog -->
<Dialog.Root bind:open={changeColorDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Change Collection Color</Dialog.Title>
      <Dialog.Description>
        Select a new color for "{collection.name}".
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4">
      <HueSlider
        bind:value={newColorHue}
        {hueToHex}
        label="Choose Collection Color"
      >
        {#snippet previewDescription()}
          This color will be applied to "{collection.name}"
        {/snippet}
      </HueSlider>
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (changeColorDialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={onChangeColor}>Change Color</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
