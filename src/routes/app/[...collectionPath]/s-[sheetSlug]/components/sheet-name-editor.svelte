<script lang="ts">
  import { Pen } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import { useSheetNameEditor } from "../runes/use-sheet-name-editor.svelte";

  let {
    sheetId,
    sheetName,
    onRename,
  }: {
    sheetId: string;
    sheetName: string;
    onRename: (newName: string) => boolean | Promise<boolean>;
  } = $props();

  const editor = useSheetNameEditor({
    source: () => ({
      id: sheetId,
      name: sheetName,
    }),
  });
</script>

<div class="flex items-center gap-3">
  {#if editor.state.isEditing}
    <input
      use:editor.registerInputRef
      bind:value={editor.state.editingName}
      class="text-3xl font-semibold tracking-tight bg-transparent border-none outline-none focus:ring-0 p-0 m-0 w-full min-w-75"
      onkeydown={editor.handleKeydown}
      onblur={() => editor.handleBlur(onRename)}
    />
  {:else}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <h1
      class="text-3xl font-semibold tracking-tight cursor-text"
      onclick={editor.startEditing}
      title="Click to rename"
    >
      {sheetName}
    </h1>
    <Button
      variant="ghost"
      size="icon"
      class="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground shrink-0"
      onclick={editor.startEditing}
    >
      <Pen class="h-4 w-4" />
      <span class="sr-only">Rename sheet</span>
    </Button>
  {/if}
</div>


