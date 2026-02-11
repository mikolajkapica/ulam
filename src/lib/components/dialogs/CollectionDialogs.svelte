<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import type { CollectionWithCounts } from "$lib/api";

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
    hueToHex,
  }: {
    createDialogOpen?: boolean;
    renameDialogOpen?: boolean;
    deleteDialogOpen?: boolean;
    changeColorDialogOpen?: boolean;
    selectedCollection: CollectionWithCounts | null;
    newCollectionName?: string;
    customHue?: number;
    onCreate: () => void;
    onRename: () => void;
    onDelete: () => void;
    onChangeColor: () => void;
    hueToHex: (hue: number) => string;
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
        onkeydown={(e) => {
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
        onkeydown={(e) => {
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
      <div class="space-y-3">
        <label for="customHue" class="text-sm font-medium">
          Choose Collection Color
        </label>

        <div class="space-y-3">
          <div class="relative">
            <input
              id="customHue"
              type="range"
              min="0"
              max="360"
              bind:value={customHue}
              class="hue-slider w-full h-10 rounded-lg appearance-none cursor-pointer"
              style="background: linear-gradient(to right,
                #ff0000 0%,
                #ffff00 16.67%,
                #00ff00 33.33%,
                #00ffff 50%,
                #0000ff 66.67%,
                #ff00ff 83.33%,
                #ff0000 100%); --thumb-color: {hueToHex(customHue)}"
            />
          </div>

          <div class="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <div
              class="w-12 h-12 rounded-lg border-2 border-border shadow-sm"
              style="background-color: {hueToHex(customHue)}"
            ></div>
            <div class="flex-1">
              <p class="text-sm font-medium">Hue: {customHue}°</p>
              <p class="text-xs text-muted-foreground">
                This color will be applied to "{selectedCollection?.name}"
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (changeColorDialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={onChangeColor}>Change Color</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<style>
  .hue-slider::-webkit-slider-thumb {
    appearance: none;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--thumb-color, #3b82f6);
    border: 3px solid white;
    cursor: pointer;
    box-shadow:
      0 2px 8px rgba(0, 0, 0, 0.4),
      0 0 0 1px rgba(0, 0, 0, 0.1);
    transition: transform 0.1s ease;
  }

  .hue-slider::-webkit-slider-thumb:hover {
    transform: scale(1.15);
  }

  .hue-slider::-moz-range-thumb {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--thumb-color, #3b82f6);
    border: 3px solid white;
    cursor: pointer;
    box-shadow:
      0 2px 8px rgba(0, 0, 0, 0.4),
      0 0 0 1px rgba(0, 0, 0, 0.1);
    transition: transform 0.1s ease;
  }

  .hue-slider::-moz-range-thumb:hover {
    transform: scale(1.15);
  }

  .hue-slider::-webkit-slider-runnable-track {
    height: 40px;
    border-radius: 8px;
    border: 2px solid rgba(0, 0, 0, 0.1);
  }

  .hue-slider::-moz-range-track {
    height: 40px;
    border-radius: 8px;
    border: 2px solid rgba(0, 0, 0, 0.1);
  }
</style>
