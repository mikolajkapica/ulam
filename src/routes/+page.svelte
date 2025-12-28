<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable/index.js";
  import * as Tooltip from "$lib/components/ui/tooltip/index.js";
  import ScrollArea from "@/components/ui/scroll-area/scroll-area.svelte";
  import Upload from "@/components/upload.svelte";
  import { Settings, UploadCloud, Plus, FolderPlus } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { uploadState } from "$lib/state.svelte";
  import { toast } from "svelte-sonner";
  import { cn } from "$lib/utils";

  let dragCounter = $state(0);
  let isDragging = $derived(dragCounter > 0);
  let fileInput = $state<HTMLInputElement>();

  const onDragEnter = (e: DragEvent) => {
    e.preventDefault();
    dragCounter++;
  };

  const onDragLeave = (e: DragEvent) => {
    e.preventDefault();
    dragCounter--;
  };

  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
  };

  const onDrop = async (e: DragEvent) => {
    e.preventDefault();
    dragCounter = 0;
    const droppedFiles = Array.from(e.dataTransfer?.files ?? []);
    if (droppedFiles.length > 0) {
      const allowedFiles = droppedFiles.filter(
        (f) =>
          f.type === "application/pdf" ||
          f.type.startsWith("image/") ||
          f.type.startsWith("text/"),
      );
      if (allowedFiles.length < droppedFiles.length) {
        toast.error("Only PDF, images, and text files are allowed");
      }
      if (allowedFiles.length > 0) {
        await uploadState.upload(allowedFiles);
      }
    }
  };

  const handleFileSelect = async (e: Event) => {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      const selectedFiles = Array.from(target.files);
      const allowedFiles = selectedFiles.filter(
        (f) =>
          f.type === "application/pdf" ||
          f.type.startsWith("image/") ||
          f.type.startsWith("text/"),
      );
      if (allowedFiles.length < selectedFiles.length) {
        toast.error("Only PDF, images, and text files are allowed");
      }
      if (allowedFiles.length > 0) {
        await uploadState.upload(allowedFiles);
      }
      target.value = "";
    }
  };
</script>

<div class="h-screen overflow-y-hidden">
  <Resizable.PaneGroup direction="horizontal">
    <Resizable.Pane defaultSize={30}>
      <div
        class={cn(
          "relative flex h-full flex-col p-4 transition-colors duration-200",
          isDragging &&
            "outline-primary outline-2 -outline-offset-2 outline-dashed",
        )}
        ondragenter={onDragEnter}
        ondragleave={onDragLeave}
        ondragover={onDragOver}
        ondrop={onDrop}
        role="region"
        aria-label="File drop zone"
      >
        {#if isDragging}
          <div
            class="bg-background/80 pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center gap-2 backdrop-blur-sm"
          >
            <UploadCloud class="text-primary size-10 animate-bounce" />
            <p class="text-lg font-medium">Drop files here</p>
          </div>
        {/if}

        <div class="mb-4 flex items-center justify-between">
          <h1 class="text-xl font-bold">Ulam</h1>
          <div class="flex items-center gap-1">
            <Tooltip.Root>
              <Tooltip.Trigger>
                {#snippet child({ props })}
                  <Button
                    {...props}
                    variant="ghost"
                    size="icon"
                    class="size-8"
                    onclick={async () => {
                      const name = prompt("Enter folder name:");
                      if (name) await uploadState.createDirectory(name);
                    }}
                  >
                    <FolderPlus class="size-4" />
                  </Button>
                {/snippet}
              </Tooltip.Trigger>
              <Tooltip.Content side="bottom">New Folder</Tooltip.Content>
            </Tooltip.Root>

            <Tooltip.Root>
              <Tooltip.Trigger>
                {#snippet child({ props })}
                  <Button
                    {...props}
                    variant="ghost"
                    size="icon"
                    class="size-8"
                    onclick={() => fileInput?.click()}
                  >
                    <Plus class="size-4" />
                  </Button>
                {/snippet}
              </Tooltip.Trigger>
              <Tooltip.Content side="bottom">
                Upload PDF, images, or text documents
              </Tooltip.Content>
            </Tooltip.Root>
          </div>
        </div>

        <input
          bind:this={fileInput}
          type="file"
          accept="application/pdf,image/*,text/*"
          multiple
          class="hidden"
          onchange={handleFileSelect}
        />
        <div class="flex-1 overflow-y-auto">
          <Upload />
        </div>
        <div class="mt-auto border-t pt-2">
          <Button
            variant="ghost"
            class="w-full justify-start gap-2"
            href="/settings"
          >
            <Settings class="h-4 w-4" />
            Settings
          </Button>
        </div>
      </div>
    </Resizable.Pane>
    <Resizable.Handle />
    <Resizable.Pane defaultSize={70}>
      <ScrollArea class="h-full">
        <div class="p-4">YYOOO</div>
      </ScrollArea>
    </Resizable.Pane>
  </Resizable.PaneGroup>
</div>
