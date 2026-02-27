<script lang="ts">
  import SheetOverviewSections from "./components/sheet-overview-sections.svelte";
  import { SHEET_STATE } from "$lib/features/sheets/sheet-state";
  import { extractProblems } from "$lib/features/problems/api.remote";
  import { getSheetByPath } from "$lib/features/collections/api.remote";
  import {
    getSheetUploads,
    retryExtraction,
    updateSheet,
  } from "$lib/features/sheets/api.remote";
  import { fileToBase64, runRemoteAction, slugify } from "$lib/utils";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import SheetHeader from "./components/sheet-header.svelte";

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived(page.params.sheetSlug ?? "");

  function buildSheetPath(slug: string) {
    return collectionPath
      ? `/app/${collectionPath}/s-${slug}`
      : `/app/s-${slug}`;
  }

  const sheetPath = $derived(buildSheetPath(sheetSlug));
  const rawBaseUrl = $derived(`${sheetPath}/raw`);

  const sheetRequest = $derived(getSheetByPath({ collectionPath, sheetSlug }));
  const sheet = $derived(await sheetRequest);

  const uploadsRequest = $derived(getSheetUploads({ sheetId: sheet.id }));
  const uploads = $derived(await uploadsRequest);

  const sheetHeaderData = $derived({
    id: sheet.id,
    name: sheet.name,
    errorMessage: sheet.errorMessage,
    state: sheet.state,
    problemCount: sheet.problemCount,
  });

  function getRawUrl(uploadId: string, fileName: string | null) {
    const safeFileName = encodeURIComponent(fileName ?? `upload-${uploadId}`);
    return `${rawBaseUrl}/${safeFileName}?id=${uploadId}`;
  }

  function refreshSheet() {
    sheetRequest.refresh();
  }

  function refreshSheetAndUploads() {
    sheetRequest.refresh();
    uploadsRequest.refresh();
  }

  usePollingRefresh({
    shouldPoll: () => sheet.state === SHEET_STATE.PROCESSING,
    refresh: refreshSheet,
    interval: 1500,
  });

  async function onAddFiles(files: FileList) {
    if (files.length === 0) {
      return;
    }

    const selectedFiles = Array.from(files);

    await runRemoteAction({
      action: async () => {
        for (const file of selectedFiles) {
          const base64 = await fileToBase64(file);
          await extractProblems({
            sheetId: sheet.id,
            fileData: base64,
            mimeType: file.type,
            fileName: file.name,
            processAfterUpload: true,
            processCurrentUploadOnly: true,
          });
        }
      },
      errorMessage: "Failed to add files to sheet. Please try again.",
      successMessage:
        selectedFiles.length === 1
          ? "File added to sheet."
          : `${selectedFiles.length} files added to sheet.`,
      refresh: refreshSheetAndUploads,
    });
  }

  async function handleRenameSheet(newName: string): Promise<boolean> {
    const trimmedName = newName.trim();
    if (!trimmedName || trimmedName === sheet.name) {
      return true;
    }

    const result = await runRemoteAction({
      action: () => updateSheet({ id: sheet.id, newName: trimmedName }),
      errorMessage: "Failed to rename sheet.",
      successMessage: "Sheet renamed successfully.",
    });

    if (result === null) {
      return false;
    }

    await goto(buildSheetPath(slugify(trimmedName)), { invalidateAll: true });
    return true;
  }

  async function handleRetryExtraction() {
    await runRemoteAction({
      action: () => retryExtraction({ sheetId: sheet.id }),
      errorMessage: "Failed to retry extraction.",
      refresh: refreshSheet,
    });
  }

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

<div class="w-full max-w-4xl mx-auto py-10 space-y-8">
  <header class="flex flex-col md:flex-row md:items-end justify-between gap-6">
    <div class="space-y-1.5 w-full md:w-auto">
      <h1 class="text-3xl font-semibold tracking-tight">
        {sheet.name}
      </h1>

      <div class="flex items-center text-sm text-muted-foreground font-medium">
        {#if sheet.state === SHEET_STATE.READY}
          <span
            class="bg-secondary/50 px-2 py-0.5 rounded text-secondary-foreground text-xs uppercase tracking-wide"
          >
            {sheet.problemCount}
            {sheet.problemCount === 1 ? "problem" : "problems"}
          </span>
        {:else if sheet.state === SHEET_STATE.PROCESSING}
          <span
            class="flex items-center gap-1 bg-muted px-2 py-0.5 rounded text-xs uppercase tracking-wide"
          >
            Extracting
            <Spinner class="size-3.5" />
          </span>
        {:else if sheet.state === SHEET_STATE.FAILED}
          <div class="flex items-center gap-3 text-destructive">
            <span class="text-xs uppercase tracking-wide font-bold">
              {sheet.errorMessage || "Extraction failed"}
            </span>
            <Button
              variant="outline"
              size="sm"
              class="h-7 px-2 text-xs rounded-md"
              onclick={onRetryExtraction}
            >
              <RotateCcw class="h-3 w-3 mr-1.5" />
              Retry
            </Button>
          </div>
        {/if}
      </div>
    </div>
  </header>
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
</div>
