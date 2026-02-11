<script lang="ts">
  import HueSlider from "@/components/HueSlider.svelte";
  import { Button } from "@/components/ui/button";
  import * as Dialog from "@/components/ui/dialog";
  import type { Collection } from "@/server/db/schema";
  import { hueToHex } from "@/utils";
  import { updateCollection } from "../api.remote";
  import { toast } from "svelte-sonner";

  const { collection } = $props<{
    collection: Collection;
  }>();

  let newColorHue = $derived(collection.colorHue);
  let changeColorDialogOpen = $state(false);

  export function open(): void {
    newColorHue = collection.colorHue;
    changeColorDialogOpen = true;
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
