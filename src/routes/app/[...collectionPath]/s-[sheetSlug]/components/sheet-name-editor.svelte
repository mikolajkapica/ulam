<script lang="ts">
  import { Pen } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";

  let {
    sheetId,
    sheetName,
    onRename,
  }: {
    sheetId: string;
    sheetName: string;
    onRename: (newName: string) => boolean | Promise<boolean>;
  } = $props();

  type SheetNameSource = {
    id: string;
    name: string;
  };

  function source(): SheetNameSource {
    return {
      id: sheetId,
      name: sheetName,
    };
  }

  const initialSource = source();

  const state1 = $state({
    activeSheetId: initialSource.id,
    isEditing: false,
    isCanceling: false,
    editingName: initialSource.name,
  });

  let inputRef = $state<HTMLInputElement | null>(null);

  function registerInputRef(node: HTMLInputElement) {
    inputRef = node;

    return {
      destroy() {
        if (inputRef === node) {
          inputRef = null;
        }
      },
    };
  }

  function startEditing() {
    state1.editingName = source().name;
    state1.isEditing = true;
    setTimeout(() => inputRef?.focus(), 0);
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      inputRef?.blur();
      return;
    }

    if (event.key === "Escape") {
      state1.isCanceling = true;
      state1.isEditing = false;
      state1.editingName = source().name;
      inputRef?.blur();
    }
  }

  async function handleBlur() {
    if (state1.isCanceling) {
      state1.isCanceling = false;
      return;
    }

    const currentSheet = source();
    const nextName = state1.editingName.trim();

    if (!nextName || nextName === currentSheet.name) {
      state1.isEditing = false;
      state1.editingName = currentSheet.name;
      return;
    }

    const didRename = await onRename(nextName);
    if (didRename) {
      state1.isEditing = false;
    }
  }

  $effect(() => {
    const currentSheet = source();

    if (currentSheet.id !== state1.activeSheetId) {
      state1.activeSheetId = currentSheet.id;
      state1.isEditing = false;
      state1.isCanceling = false;
      state1.editingName = currentSheet.name;
      return;
    }

    if (!state1.isEditing && state1.editingName !== currentSheet.name) {
      state1.editingName = currentSheet.name;
    }
  });
</script>

<div class="flex items-center gap-3">
  {#if state1.isEditing}
    <input
      use:registerInputRef
      bind:value={state1.editingName}
      class="text-3xl font-semibold tracking-tight bg-transparent border-none outline-none focus:ring-0 p-0 m-0 w-full min-w-75"
      onkeydown={handleKeydown}
      onblur={handleBlur}
    />
  {:else}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <h1
      class="text-3xl font-semibold tracking-tight cursor-text"
      onclick={startEditing}
      title="Click to rename"
    >
      {sheetName}
    </h1>
    <Button
      variant="ghost"
      size="icon"
      class="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground shrink-0"
      onclick={startEditing}
    >
      <Pen class="h-4 w-4" />
      <span class="sr-only">Rename sheet</span>
    </Button>
  {/if}
</div>
