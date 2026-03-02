<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import * as Select from "$lib/components/ui/select";
  import { Button } from "$lib/components/ui/button";

  export type MoveDestinationOption = {
    disabled?: boolean;
    id: string;
    label: string;
  };

  const {
    description,
    destinations,
    initialDestinationId,
    isOpen,
    onCancel,
    onConfirm,
    onOpenChange,
    title = "Move to Collection",
  } = $props<{
    description: string;
    destinations: MoveDestinationOption[];
    initialDestinationId?: string;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: (destinationId: string) => void;
    onCancel: () => void;
    title?: string;
  }>();

  let selectedDestinationId = $state<string | undefined>(undefined);

  const hasValidDestinations = $derived(
    destinations.some(
      (destination: MoveDestinationOption) => !destination.disabled,
    ),
  );

  const selectedDestinationLabel = $derived.by(() => {
    if (!selectedDestinationId) {
      return "Select a destination";
    }

    const found = destinations.find(
      (destination: MoveDestinationOption) =>
        destination.id === selectedDestinationId,
    );
    return found?.label ?? "Select a destination";
  });

  function isDestinationDisabled(destinationId: string) {
    const found = destinations.find(
      (destination: MoveDestinationOption) => destination.id === destinationId,
    );
    return found?.disabled ?? false;
  }

  $effect(() => {
    if (!isOpen) {
      return;
    }

    if (initialDestinationId && !isDestinationDisabled(initialDestinationId)) {
      selectedDestinationId = initialDestinationId;
      return;
    }

    selectedDestinationId = undefined;
  });

  function handleConfirm(): void {
    if (!selectedDestinationId || isDestinationDisabled(selectedDestinationId)) {
      return;
    }

    onConfirm(selectedDestinationId);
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
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Description>{description}</Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4">
      <Select.Root type="single" bind:value={selectedDestinationId}>
        <Select.Trigger class="w-full">
          {selectedDestinationLabel}
        </Select.Trigger>
        <Select.Content>
          {#each destinations as destination (destination.id)}
            <Select.Item
              value={destination.id}
              label={destination.label}
              disabled={destination.disabled}
            >
              {destination.label}
            </Select.Item>
          {/each}
        </Select.Content>
      </Select.Root>
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={handleCancel}>Cancel</Button>
      <Button
        onclick={handleConfirm}
        disabled={!selectedDestinationId || !hasValidDestinations}
      >
        Move
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
