<script lang="ts">
  import { ExternalLink, FileText, Plus } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";

  type Props = {
    uploads: { id: string; mimeType: string; fileName: string | null }[];
    getRawUrl: (uploadId: string, fileName: string | null) => string;
    onAddFiles: (files: FileList) => void | Promise<void>;
  };

  let { uploads, getRawUrl, onAddFiles }: Props = $props();

  let fileInput = $state<HTMLInputElement | null>(null);
  let isAddingFiles = $state(false);

  async function handleFileChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const selectedFiles = input.files;

    if (!selectedFiles || selectedFiles.length === 0 || isAddingFiles) {
      return;
    }

    isAddingFiles = true;

    try {
      await onAddFiles(selectedFiles);
    } finally {
      isAddingFiles = false;
      input.value = "";
    }
  }

  function fileTypeLabel(mimeType: string) {
    switch (mimeType) {
      case "application/pdf":
        return "PDF Document";
      case "image/jpeg":
      case "image/png":
      case "image/gif":
      case "image/webp":
        return "Image Resource";
      default:
        return "System File";
    }
  }
</script>

<section class="space-y-4">
  <!-- Header -->
  <div class="flex items-center justify-between">
    <h2
      class="text-sm font-bold uppercase tracking-widest text-muted-foreground/80"
    >
      Files
    </h2>
  </div>

  <!-- Upload List -->
  {#if uploads.length > 0}
    <div
      class="grid grid-cols-1 divide-y border rounded-lg overflow-hidden bg-card/30"
    >
      {#each uploads as upload (upload.id)}
        {@const rawUrl = getRawUrl(upload.id, upload.fileName)}
        <a
          href={rawUrl}
          target="_blank"
          rel="noreferrer"
          class="flex items-center justify-between gap-4 p-4 group hover:bg-muted/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-1"
        >
          <div class="flex items-center gap-4 min-w-0">
            <div
              class="h-10 w-10 shrink-0 flex items-center justify-center bg-muted rounded-md border shadow-sm overflow-hidden"
            >
              <FileText
                class="h-5 w-5 text-muted-foreground/70"
                strokeWidth={1.5}
              />
            </div>

            <div class="flex-col min-w-0 flex">
              <span
                class="text-sm font-semibold text-foreground/90 truncate group-hover:text-foreground group-hover:underline underline-offset-4 decoration-2 decoration-primary/30"
              >
                {upload.fileName}
              </span>
              <span
                class="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-wider"
              >
                {fileTypeLabel(upload.mimeType)}
              </span>
            </div>
          </div>

          <div
            class="flex items-center gap-2 rounded-md h-8 text-xs font-medium text-muted-foreground group-hover:text-foreground"
          >
            <span>
              View <ExternalLink class="h-3 w-3 ml-1.5" />
            </span>
          </div>
        </a>
      {/each}
    </div>
  {:else}
    <div
      class="py-16 border-2 border-dashed rounded-xl flex flex-col items-center justify-center text-center bg-muted/20"
    >
      <div
        class="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4"
      >
        <Plus class="h-6 w-6 text-muted-foreground/40" />
      </div>
      <p class="text-sm font-medium text-muted-foreground">
        No resources available.
      </p>
      <p class="text-xs text-muted-foreground/60 mt-1">
        Upload PDF or Image files to start processing.
      </p>
    </div>
  {/if}

  <!-- Actions -->
  <div class="flex justify-start pt-2">
    <Button
      variant="outline"
      size="sm"
      class="rounded-md shadow-sm h-9"
      disabled={isAddingFiles}
      onclick={() => fileInput?.click()}
    >
      <Plus class="h-4 w-4 mr-2" />
      {isAddingFiles ? "Uploading..." : "Add Files"}
    </Button>
  </div>
</section>

<input
  bind:this={fileInput}
  type="file"
  multiple
  accept=".pdf,image/*"
  class="hidden"
  onchange={handleFileChange}
/>
