<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { getSheetByPath } from "$lib/collections/api.remote";
  import { extractProblems } from "$lib/problems/api.remote";
  import {
    getSheetUploads,
    retryExtraction,
    updateSheet,
  } from "$lib/sheets/api.remote";
  import { fileToBase64, slugify } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import AnimatedEllipsis from "$lib/components/AnimatedEllipsis.svelte";
  import { Button } from "$lib/components/ui/button";
  import {
    FileText,
    Plus,
    RotateCcw,
    ExternalLink,
    Edit2,
  } from "@lucide/svelte";
  import { toast } from "svelte-sonner";

  const collectionPath = $derived(page.params.collectionPath || "");
  const sheetSlug = $derived(page.params.sheetSlug!);
  const problemId = $derived(page.params.problemId);

  const pageData = $derived(
    await (async () => {
      const sheet = await getSheetByPath({ collectionPath, sheetSlug });
      const uploads = await getSheetUploads({ sheetId: sheet.id });
      return { sheet, uploads };
    })(),
  );
  const sheet = $derived(pageData?.sheet ?? null);
  const uploads = $derived(
    Array.isArray(pageData?.uploads) ? pageData.uploads : [],
  );
  const rawBaseUrl = $derived(
    collectionPath
      ? `/${collectionPath}/s-${sheetSlug}/raw`
      : `/s-${sheetSlug}/raw`,
  );
  const getRawUrl = (uploadId: string, fileName: string | null) =>
    `${rawBaseUrl}/${encodeURIComponent(fileName ?? `upload-${uploadId}`)}?id=${uploadId}`;
  const showUploads = $derived(!problemId);

  let fileInput = $state<HTMLInputElement | undefined>(undefined);
  let isAddingFiles = $state(false);

  let isEditingName = $state(false);
  let isCanceling = false;
  let editingName = $state("");
  let nameInputRef: HTMLInputElement | null = $state(null);

  usePollingRefresh({
    shouldPoll: () => sheet?.state === "processing",
    refresh: () => {
      if (!sheet) {
        return;
      }
      getSheetByPath({
        collectionPath,
        sheetSlug,
      }).refresh();
      getSheetUploads({ sheetId: sheet.id }).refresh();
    },
  });

  async function handleAddFiles(files: FileList | null) {
    if (!sheet || !files || files.length === 0 || isAddingFiles) {
      return;
    }

    isAddingFiles = true;
    const selectedFiles = Array.from(files);

    try {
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

      toast.success(
        selectedFiles.length === 1
          ? "File added to sheet."
          : `${selectedFiles.length} files added to sheet.`,
      );
      getSheetByPath({
        collectionPath,
        sheetSlug,
      }).refresh();
      getSheetUploads({ sheetId: sheet.id }).refresh();
    } catch (error) {
      console.error("Error adding files to sheet:", error);
      toast.error("Failed to add files to sheet. Please try again.");
    } finally {
      isAddingFiles = false;
      if (fileInput) {
        fileInput.value = "";
      }
    }
  }

  function startEditingName() {
    if (!sheet) {
      return;
    }
    editingName = sheet.name;
    isEditingName = true;
    setTimeout(() => nameInputRef?.focus(), 0);
  }

  async function handleRename() {
    if (isCanceling) {
      isCanceling = false;
      return;
    }

    const newName = editingName.trim();
    if (!sheet || !newName || newName === sheet.name) {
      isEditingName = false;
      return;
    }

    try {
      await updateSheet({
        id: sheet.id,
        oldCollectionId: sheet.collectionId,
        newName,
      });
      toast.success("Sheet renamed successfully.");
      isEditingName = false;

      const newSlug = slugify(newName);
      const newPath = collectionPath
        ? `/${collectionPath}/s-${newSlug}`
        : `/s-${newSlug}`;
      goto(newPath, { invalidateAll: true });
    } catch (error) {
      console.error("Error renaming sheet:", error);
      toast.error("Failed to rename sheet.");
    }
  }
</script>

{#if sheet}
  <div class="w-full max-w-4xl mx-auto py-10 space-y-8">
    <header
      class="flex flex-col md:flex-row md:items-end justify-between gap-6"
    >
      <div class="space-y-1.5 w-full md:w-auto">
        <div class="flex items-center gap-3">
          {#if isEditingName}
            <input
              bind:this={nameInputRef}
              bind:value={editingName}
              class="text-3xl font-semibold tracking-tight bg-transparent border-none outline-none focus:ring-0 p-0 m-0 w-full min-w-75"
              onkeydown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  nameInputRef?.blur();
                }
                if (e.key === "Escape") {
                  isCanceling = true;
                  isEditingName = false;
                }
              }}
              onblur={handleRename}
            />
          {:else}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
            <h1
              class="text-3xl font-semibold tracking-tight cursor-text"
              onclick={startEditingName}
              title="Click to rename"
            >
              {sheet.name}
            </h1>
            <Button
              variant="ghost"
              size="icon"
              class="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground shrink-0"
              onclick={startEditingName}
            >
              <Edit2 class="h-4 w-4" />
              <span class="sr-only">Rename sheet</span>
            </Button>
          {/if}
        </div>
        <div
          class="flex items-center text-sm text-muted-foreground font-medium"
        >
          {#if sheet.state === "ready"}
            <span
              class="bg-secondary/50 px-2 py-0.5 rounded text-secondary-foreground text-xs uppercase tracking-wide"
            >
              {sheet.problemCount}
              {sheet.problemCount === 1 ? "problem" : "problems"}
            </span>
          {:else if sheet.state === "processing"}
            <span
              class="flex items-center gap-1 bg-muted px-2 py-0.5 rounded text-xs uppercase tracking-wide"
            >
              Extracting<AnimatedEllipsis />
            </span>
          {:else if sheet.state === "failed"}
            <div class="flex items-center gap-3 text-destructive">
              <span class="text-xs uppercase tracking-wide font-bold">
                {sheet.errorMessage || "Extraction failed"}
              </span>
              <Button
                variant="outline"
                size="sm"
                class="h-7 px-2 text-xs rounded-md"
                onclick={async () => {
                  await retryExtraction({ sheetId: sheet.id });
                  getSheetByPath({
                    collectionPath,
                    sheetSlug,
                  }).refresh();
                }}
              >
                <RotateCcw class="h-3 w-3 mr-1.5" />
                Retry
              </Button>
            </div>
          {/if}
        </div>
      </div>
    </header>

    <input
      bind:this={fileInput}
      type="file"
      multiple
      accept=".pdf,image/*"
      class="hidden"
      onchange={(e) =>
        handleAddFiles((e.currentTarget as HTMLInputElement).files)}
    />

    {#if showUploads}
      <section class="space-y-4">
        <div class="flex items-center justify-between">
          <h2
            class="text-sm font-bold uppercase tracking-widest text-muted-foreground/80"
          >
            Files
          </h2>
        </div>

        {#if uploads.length > 0}
          <div
            class="grid grid-cols-1 divide-y border rounded-lg overflow-hidden bg-card/30"
          >
            {#each uploads as upload (upload.id)}
              <div class="flex items-center justify-between gap-4 p-4 group">
                <div class="flex items-center gap-4 min-w-0">
                  <div
                    class="h-10 w-10 shrink-0 flex items-center justify-center bg-muted rounded-md border shadow-sm overflow-hidden"
                  >
                    {#if upload.mimeType.startsWith("image/")}
                      <img
                        src={getRawUrl(upload.id, upload.fileName)}
                        alt={upload.fileName}
                        class="h-full w-full object-cover"
                      />
                    {:else}
                      <FileText
                        class="h-5 w-5 text-muted-foreground/70"
                        strokeWidth={1.5}
                      />
                    {/if}
                  </div>

                  <div class="flex-col min-w-0 flex">
                    <a
                      href={getRawUrl(upload.id, upload.fileName)}
                      target="_blank"
                      rel="noreferrer"
                      class="text-sm font-semibold text-foreground/90 truncate hover:text-foreground hover:underline underline-offset-4 decoration-2 decoration-primary/30"
                    >
                      {upload.fileName ?? `Upload ${upload.id}`}
                    </a>
                    <span
                      class="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-wider"
                    >
                      {#if upload.mimeType === "application/pdf"}
                        PDF Document
                      {:else if upload.mimeType.startsWith("image/")}
                        Image Resource
                      {:else}
                        System File
                      {/if}
                    </span>
                  </div>
                </div>

                <div class="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    class="rounded-md h-8 text-xs font-medium text-muted-foreground hover:text-foreground"
                    href={getRawUrl(upload.id, upload.fileName)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View <ExternalLink class="h-3 w-3 ml-1.5" />
                  </Button>
                </div>
              </div>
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
    {/if}
  </div>
{/if}
