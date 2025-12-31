<script lang="ts">
  import { onMount } from "svelte";
  import * as Resizable from "$lib/components/ui/resizable/index.js";
  import ScrollArea from "$lib/components/ui/scroll-area/scroll-area.svelte";
  import Upload from "$lib/components/upload.svelte";
  import {
    Settings,
    UploadCloud,
    Upload as UploadIcon,
    FolderPlus,
  } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { appState } from "$lib/state.svelte";
  import { cn } from "$lib/utils";

  let dragCounter = $state(0);
  let isDragging = $derived(dragCounter > 0);
  let fileInput = $state<HTMLInputElement>();
  let isMounted = $state(false);
  let initialLayout = $state<number[]>([30, 70]);

  onMount(async () => {
    await appState.init();
    isMounted = true;
  });

  async function onDrop(e: DragEvent) {
    e.preventDefault();
    dragCounter = 0;
    if (e.dataTransfer?.files) {
      await appState.upload(Array.from(e.dataTransfer.files));
    }
  }

  async function handleFileSelect(e: Event) {
    const files = (e.target as HTMLInputElement).files;
    if (files) {
      await appState.upload(Array.from(files));
      (e.target as HTMLInputElement).value = "";
    }
  }
</script>

<div
  class="h-screen overflow-hidden"
  onclick={() => appState.select(null)}
  role="presentation"
>
  {#if isMounted}
    <Resizable.PaneGroup direction="horizontal">
      <Resizable.Pane defaultSize={initialLayout[0]} minSize={15}>
        <div
          class={cn(
            "relative flex h-full flex-col py-4 transition-all",
            isDragging &&
              "bg-primary/5 outline-primary outline-2 -outline-offset-2 outline-dashed",
          )}
          ondragenter={(e) => {
            e.preventDefault();
            dragCounter++;
          }}
          ondragleave={(e) => {
            e.preventDefault();
            dragCounter--;
          }}
          ondragover={(e) => e.preventDefault()}
          ondrop={onDrop}
          role="region"
        >
          {#if isDragging}
            <div
              class="pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center gap-2 backdrop-blur-[1px]"
            >
              <UploadCloud class="text-primary size-10 animate-bounce" />
              <p class="font-medium">Release to upload</p>
            </div>
          {/if}

          <div class="mb-4 flex items-center justify-between px-4">
            <h1 class="text-xl font-bold">Ulam</h1>
            <div class="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                class="size-8"
                onclick={(e) => {
                  e.stopPropagation();
                  const name = prompt("Folder name:");
                  if (name) appState.createDirectory(name);
                }}
              >
                <FolderPlus class="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                class="size-8"
                onclick={(e) => {
                  e.stopPropagation();
                  fileInput?.click();
                }}
              >
                <UploadIcon class="size-4" />
              </Button>
            </div>
          </div>

          <input
            bind:this={fileInput}
            type="file"
            multiple
            class="hidden"
            onchange={handleFileSelect}
          />

          <div class="flex-1 overflow-hidden">
            <Upload />
          </div>

          <div class="mt-auto px-2 pt-4">
            <Button
              variant="ghost"
              class="w-full justify-start gap-2"
              href="/settings"
            >
              <Settings class="size-4" />
              Settings
            </Button>
          </div>
        </div>
      </Resizable.Pane>

      <Resizable.Handle />

      <Resizable.Pane defaultSize={initialLayout[1]}>
        <div
          class="h-full"
          onclick={(e) => e.stopPropagation()}
          role="presentation"
        >
          <ScrollArea class="h-full w-full">
            {#if appState.selectedNode}
              <div class="mx-auto max-w-4xl p-8 lg:p-16">
                <div class="mb-10">
                  <span
                    class="text-primary text-xs font-bold uppercase tracking-widest"
                  >
                    {appState.selectedNode.type}
                  </span>
                  <h2 class="mt-1 text-4xl font-black tracking-tight">
                    {appState.selectedNode.name}
                  </h2>
                </div>

                {#if appState.selectedNode.type === "exercise"}
                  <div class="space-y-8">
                    <div class="rounded-2xl border bg-card p-8 shadow-sm">
                      <div
                        class="prose prose-slate dark:prose-invert max-w-none"
                      >
                        <p class="text-lg leading-relaxed whitespace-pre-wrap">
                          {appState.selectedNode.content ||
                            "No content generated yet. Click 'Regenerate' to create this exercise."}
                        </p>
                      </div>
                    </div>

                    <div class="flex items-center gap-3">
                      <Button size="lg" disabled={!appState.llmKey}
                        >Start solving</Button
                      >
                      <Button
                        variant="outline"
                        size="lg"
                        disabled={!appState.llmKey}>Regenerate</Button
                      >
                      {#if !appState.llmKey}
                        <span class="text-destructive text-sm font-medium"
                          >API key missing in settings</span
                        >
                      {/if}
                    </div>
                  </div>
                {:else if appState.selectedNode.type === "file"}
                  <div class="grid gap-4 md:grid-cols-2">
                    <div class="rounded-xl border p-6">
                      <div
                        class="text-muted-foreground text-xs font-semibold uppercase tracking-wider"
                      >
                        Format
                      </div>
                      <div class="mt-1 text-xl font-bold">
                        {appState.selectedNode.mimeType || "Unknown"}
                      </div>
                    </div>
                    <div class="rounded-xl border p-6">
                      <div
                        class="text-muted-foreground text-xs font-semibold uppercase tracking-wider"
                      >
                        Size
                      </div>
                      <div class="mt-1 text-xl font-bold">
                        {appState.selectedNode.size
                          ? (appState.selectedNode.size / 1024).toFixed(1) +
                            " KB"
                          : "N/A"}
                      </div>
                    </div>
                  </div>
                {:else}
                  <div class="rounded-xl border border-dashed p-12 text-center">
                    <p class="text-muted-foreground">
                      Select a file or exercise to see more details.
                    </p>
                  </div>
                {/if}
              </div>
            {:else}
              <div
                class="flex h-full flex-col items-center justify-center p-12 text-center opacity-40"
              >
                <UploadCloud class="size-16 mb-4" />
                <h2 class="text-2xl font-bold">Workspace</h2>
                <p class="text-sm mt-2">
                  Select an item from the sidebar to get started.
                </p>
              </div>
            {/if}
          </ScrollArea>
        </div>
      </Resizable.Pane>
    </Resizable.PaneGroup>
  {/if}
</div>
