<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import HueSlider from "$lib/components/HueSlider.svelte";
  import { hueToHex } from "@/utils";
  import type { Collection } from "@/db/schema";

  let {
    createDialogOpen = $bindable(false),
    renameDialogOpen = $bindable(false),
    deleteDialogOpen = $bindable(false),
    changeColorDialogOpen = $bindable(false),
    selectedCollection,
    newCollectionName = $bindable(""),
    customHue = $bindable(210),
    onCreate,
    onRename,
    onDelete,
    onChangeColor,
  }: {
    createDialogOpen?: boolean;
    renameDialogOpen?: boolean;
    deleteDialogOpen?: boolean;
    changeColorDialogOpen?: boolean;
    selectedCollection:
      | (Collection & { sheetCount: number; problemCount: number })
      | null;
    newCollectionName?: string;
    customHue?: number;
    onCreate: () => void;
    onRename: () => void;
    onDelete: () => void;
    onChangeColor: () => void;
  } = $props();
</script>

<!-- Create Collection Dialog -->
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
        Are you sure you want to delete "{selectedCollection?.name}"? This will
        also delete all sheets inside. This action cannot be undone.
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
        Select a new color for "{selectedCollection?.name}".
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4">
      <HueSlider
        bind:value={customHue}
        {hueToHex}
        label="Choose Collection Color"
      >
        {#snippet previewDescription()}
          This color will be applied to "{selectedCollection?.name}"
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
