<script lang="ts">
  import { resolveRoute as resolve } from "$app/paths";
  import { onMount } from "svelte";
  import * as Resizable from "$lib/components/ui/resizable/index.js";
  import * as Tooltip from "$lib/components/ui/tooltip/index.js";
  import ScrollArea from "$lib/components/ui/scroll-area/scroll-area.svelte";
  import Upload from "$lib/components/upload.svelte";
  import {
    Settings,
    UploadCloud,
    Upload as UploadIcon,
    FolderPlus,
  } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { uploadState } from "$lib/state.svelte";
  import { toast } from "svelte-sonner";
  import { cn } from "$lib/utils";

  let dragCounter = $state(0);
  let isDragging = $derived(dragCounter > 0);
  let fileInput = $state<HTMLInputElement>();
  let isMounted = $state(false);
  let initialLayout = $state<number[]>([30, 70]);

  onMount(() => {
    const saved = localStorage.getItem("pane-sizes");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 2) {
          initialLayout = parsed;
        }
      } catch {
        // ignore
      }
    }
    isMounted = true;
  });

  const onDragEnter = (e: DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer?.types.includes("Files")) {
      dragCounter++;
    }
  };

  const onDragLeave = (e: DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer?.types.includes("Files")) {
      dragCounter--;
    }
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

<div
  class="h-screen overflow-y-hidden"
  onclick={() => (uploadState.selectedNodeId = null)}
  role="presentation"
>
  {#if isMounted}
    <Resizable.PaneGroup
      direction="horizontal"
      onLayoutChange={(sizes) => {
        localStorage.setItem("pane-sizes", JSON.stringify(sizes));
      }}
    >
      <Resizable.Pane defaultSize={initialLayout[0]}>
        <div
          class={cn(
            "relative flex h-full flex-col py-2 transition-colors duration-200",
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

          <div class="border-b pb-2 px-4 flex items-center justify-between">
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
                      <UploadIcon class="size-4" />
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
          <div class="flex-1 min-h-0">
            <Upload />
          </div>
          <div class="mt-auto border-t px-2 pt-2">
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
      <Resizable.Handle onclick={(e) => e.stopPropagation()} />
      <Resizable.Pane defaultSize={initialLayout[1]}>
        <div
          class="size-full"
          onclick={(e) => e.stopPropagation()}
          role="presentation"
        >
          <ScrollArea class="size-full">
            {#if uploadState.selectedNode}
              <div class="p-8">
                <div class="mb-8">
                  <h2 class="text-3xl font-bold tracking-tight">
                    {uploadState.selectedNode.name}
                  </h2>
                  <p class="text-muted-foreground mt-1">
                    {uploadState.selectedNode.type.charAt(0).toUpperCase() +
                      uploadState.selectedNode.type.slice(1)}
                  </p>
                </div>

                {#if uploadState.selectedNode.type === "directory"}
                  <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    <div class="rounded-xl border bg-card p-6 shadow-sm">
                      <h3 class="font-semibold">Project Overview</h3>
                      <p class="mt-2 text-sm text-muted-foreground">
                        This directory contains your learning materials and
                        exercises.
                      </p>
                    </div>
                  </div>
                {:else if uploadState.selectedNode.type === "file"}
                  <div class="space-y-6">
                    <div class="grid gap-4 md:grid-cols-2">
                      <div class="rounded-xl border bg-card p-6 shadow-sm">
                        <div class="text-sm font-medium text-muted-foreground">
                          Mime Type
                        </div>
                        <div class="mt-1 text-lg font-semibold">
                          {uploadState.selectedNode.mimeType || "Unknown"}
                        </div>
                      </div>
                      <div class="rounded-xl border bg-card p-6 shadow-sm">
                        <div class="text-sm font-medium text-muted-foreground">
                          File Size
                        </div>
                        <div class="mt-1 text-lg font-semibold">
                          {uploadState.selectedNode.size
                            ? (uploadState.selectedNode.size / 1024).toFixed(
                                2,
                              ) + " KB"
                            : "Unknown"}
                        </div>
                      </div>
                    </div>
                    <div class="rounded-xl border bg-card p-6 shadow-sm">
                      <h3 class="font-semibold">Document Content</h3>
                      <p class="mt-2 text-sm text-muted-foreground">
                        Preview and automated extraction from this document will
                        appear here once processed.
                      </p>
                    </div>
                  </div>
                {:else if uploadState.selectedNode.type === "exercise"}
                  <div class="max-w-2xl space-y-6">
                    <div class="rounded-xl border bg-card p-8 shadow-sm">
                      <div
                        class="mb-4 inline-flex items-center rounded-full bg-orange-500/10 px-2.5 py-0.5 text-xs font-semibold text-orange-500"
                      >
                        Active Question
                      </div>
                      <h3 class="text-xl font-bold">
                        {uploadState.selectedNode.name}
                      </h3>
                      <div class="mt-4 prose prose-sm dark:prose-invert">
                        <p>
                          {uploadState.selectedNode.content ||
                            "No content generated for this question yet. Click 'Generate' to create a new exercise from the source document."}
                        </p>
                      </div>
                    </div>

                    {#if !uploadState.llmKey}
                      <div
                        class="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 p-4 text-sm"
                      >
                        <p class="font-semibold">API Key Missing</p>
                        <p class="mt-1">
                          Please provide an OpenAI API key in the <a
                            href={resolve("/settings")}
                            class="underline hover:opacity-80">settings</a
                          > to generate exercises.
                        </p>
                      </div>
                    {/if}

                    <div class="flex items-center gap-3">
                      <Button disabled={!uploadState.llmKey}
                        >Start Solving</Button
                      >
                      <Button variant="outline" disabled={!uploadState.llmKey}
                        >Regenerate</Button
                      >
                    </div>
                  </div>
                {/if}
              </div>
            {:else}
              <div
                class="flex h-[calc(100vh-2rem)] flex-col items-center justify-center p-8 text-center"
              >
                <div
                  class="bg-muted mb-4 flex h-20 w-20 items-center justify-center rounded-full"
                >
                  <UploadCloud class="h-10 w-10 text-muted-foreground" />
                </div>
                <h2 class="text-2xl font-bold tracking-tight">
                  No item selected
                </h2>
                <p class="text-muted-foreground mt-2 max-w-sm">
                  Select a project, document, or question from the sidebar to
                  see its details and start working.
                </p>
              </div>
            {/if}
          </ScrollArea>
        </div>
      </Resizable.Pane>
    </Resizable.PaneGroup>
  {/if}
</div>
