<script lang="ts">
  import * as ContextMenu from "$lib/components/ui/context-menu";
  import type { Collection } from "$lib/server/db/schema";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import HueSlider from "$lib/components/HueSlider.svelte";
  import { hueToHex } from "$lib/utils";
  import { deleteCollection, updateCollection } from "./api.remote";
  import { toast } from "svelte-sonner";
  import { textBookColors } from "./utils";

  const { collection } = $props<{
    collection: Collection;
  }>();

  const colors = $derived(textBookColors(collection.colorHue));

  let renameDialogOpen = $state(false);
  let deleteDialogOpen = $state(false);
  let changeColorDialogOpen = $state(false);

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

<ContextMenu.Root>
  <ContextMenu.Trigger
    class="group relative cursor-pointer w-full h-70 perspective-midrange hover:[&_.textbook-body]:-rotate-y-6 hover:[&_.textbook-body]:shadow-[8px_8px_20px_rgba(0,0,0,0.3)] block"
    onclick={() => (window.location.href = `/c-${collection.slug}`)}
  >
    <div
      class="textbook-body absolute inset-0 origin-left transition-all duration-300 ease-out transform-3d shadow-[4px_4px_12px_rgba(0,0,0,0.2)]"
    >
      <div
        class="absolute inset-0 rounded-r-lg overflow-hidden rounded-l-xs"
        style="background: linear-gradient(to bottom right, {colors.bgFrom}, {colors.bgTo})"
      >
        <div
          class="absolute inset-2.5 border border-white/15 pointer-events-none"
        ></div>

        <div
          class="absolute inset-6 flex flex-col justify-center items-center text-center"
        >
          <h3
            class="text-sm font-bold leading-snug uppercase tracking-wide max-w-full overflow-hidden line-clamp-4 [text-shadow:0_1px_2px_rgba(0,0,0,0.3)]"
            style="color: {colors.accent}"
          >
            {collection.name}
          </h3>
          <div
            class="mt-3 text-[0.7rem] font-medium opacity-80 tracking-wide"
            style="color: {colors.accent}"
          >
            {collection.sheetCount} sheet{collection.sheetCount !== 1
              ? "s"
              : ""}
          </div>
        </div>
      </div>
    </div>
  </ContextMenu.Trigger>
  <ContextMenu.Content class="w-48">
    <ContextMenu.Item
      onclick={() => (renameDialogOpen = true)}
      onkeydown={(e) => {
        if (e.key === "Enter") renameDialogOpen = true;
      }}
    >
      Rename
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={() => (changeColorDialogOpen = true)}
      onkeydown={(e) => {
        if (e.key === "Enter") changeColorDialogOpen = true;
      }}
    >
      Change color
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={() => (deleteDialogOpen = true)}
      onkeydown={(e) => {
        if (e.key === "Enter") deleteDialogOpen = true;
      }}
    >
      Delete
    </ContextMenu.Item>
  </ContextMenu.Content>
</ContextMenu.Root>

<!-- Rename Dialog -->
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

<!-- Delete Dialog -->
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

<!-- Change Color Dialog -->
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
