<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import type { Sheet } from "$lib/server/db/schema";
  import { Input } from "$lib/components/ui/input";
  import { Button } from "$lib/components/ui/button";

  const { sheet, isOpen, onOpenChange, onConfirm, onCancel } = $props<{
    sheet: Sheet;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: (newName: string) => void;
    onCancel: () => void;
  }>();

  let newSheetName = $state("");

  // Reset state when dialog opens
  $effect(() => {
    if (isOpen) {
      newSheetName = sheet.name;
    }
  });

  function handleConfirm(): void {
    onConfirm(newSheetName.trim());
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
      <Dialog.Title>Rename Sheet</Dialog.Title>
    </Dialog.Header>
    <div class="space-y-4">
      <Input
        placeholder="Sheet name"
        bind:value={newSheetName}
        onkeydown={(e: KeyboardEvent) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleConfirm();
          }
        }}
      />
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={handleCancel}>Cancel</Button>
      <Button onclick={handleConfirm}>Rename</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
