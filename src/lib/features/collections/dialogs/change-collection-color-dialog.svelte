<script lang="ts">
  import HueSlider from "$lib/features/collections/hue-slider.svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Dialog from "$lib/components/ui/dialog";
  import type { Collection } from "$lib/server/db/schema";
  import { hueToHex } from "$lib/utils";

  const { collection, isOpen, onOpenChange, onConfirm, onCancel } = $props<{
    collection: Collection;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: (newColorHue: number) => void;
    onCancel: () => void;
  }>();

  let newColorHue = $state(0);

  // Reset state when dialog opens
  $effect(() => {
    if (isOpen) {
      newColorHue = collection.colorHue;
    }
  });

  function handleConfirm(): void {
    onConfirm(newColorHue);
    onOpenChange(false);
  }

  function handleCancel(): void {
    onCancel();
    onOpenChange(false);
  }
</script>

<Dialog.Root open={isOpen} {onOpenChange}>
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
      />
      <div class="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
        <div
          class="w-12 h-12 rounded-lg border-2 border-border shadow-sm"
          style="background-color: {hueToHex(newColorHue)}"
        ></div>
        <div class="flex-1">
          <p class="text-sm font-medium">Hue: {newColorHue}°</p>
          <p class="text-xs text-muted-foreground">
            This color will be applied to "{collection.name}"
          </p>
        </div>
      </div>
    </div>

    <Dialog.Footer>
      <Button variant="outline" onclick={handleCancel}>Cancel</Button>
      <Button onclick={handleConfirm}>Change Color</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>



