<script lang="ts">
  import { page } from "$app/state";
  import { getSheetByPath } from "@/collections/api.remote";
  import { extractProblems } from "@/problems/api.remote";
  import { getSheetUploads, retryExtraction } from "@/sheets/api.remote";
  import { fileToBase64 } from "@/utils";
  import { usePollingRefresh } from "@/utils/polling.svelte";
  import AnimatedEllipsis from "@/components/AnimatedEllipsis.svelte";
  import { Button } from "$lib/components/ui/button";
  import { FileText, Plus, RotateCcw } from "@lucide/svelte";
  import { toast } from "svelte-sonner";

  const { collectionPath = "", sheetSlug, problemId } = page.params;
  if (!sheetSlug) {
    throw new Error("Missing sheetSlug in URL parameters");
  }
  const resolvedSheetSlug = sheetSlug;

  const sheet = $derived(
    await getSheetByPath({ collectionPath, sheetSlug: resolvedSheetSlug }),
  );
  const uploads = $derived(await getSheetUploads({ sheetId: sheet.id }));
  const rawBaseUrl = $derived(
    collectionPath
      ? `/${collectionPath}/s-${resolvedSheetSlug}/raw`
      : `/s-${resolvedSheetSlug}/raw`,
  );
  const getRawUrl = (uploadId: string, fileName: string | null) =>
    `${rawBaseUrl}/${encodeURIComponent(fileName ?? `upload-${uploadId}`)}?id=${uploadId}`;
  const showUploads = $derived(!problemId);

  let fileInput: HTMLInputElement | undefined;
  let isAddingFiles = $state(false);

  usePollingRefresh({
    shouldPoll: () => sheet.state === "processing",
    refresh: () => {
      getSheetByPath({
        collectionPath,
        sheetSlug: resolvedSheetSlug,
      }).refresh();
      getSheetUploads({ sheetId: sheet.id }).refresh();
    },
  });

  async function handleAddFiles(files: FileList | null) {
    if (!files || files.length === 0 || isAddingFiles) {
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
        sheetSlug: resolvedSheetSlug,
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
</script>

<div class="h-full w-full flex flex-col items-center gap-6 p-6">
  <div class="text-center space-y-2">
    <h1 class="text-2xl font-bold text-muted">{sheet.name}</h1>

    {#if sheet.state === "ready"}
      <p class="text-sm text-muted">
        {sheet.problemCount}
        {sheet.problemCount === 1 ? "problem" : "problems"}
      </p>
    {:else if sheet.state === "processing"}
      <p class="text-muted">
        Extracting problems<AnimatedEllipsis />
      </p>
    {:else if sheet.state === "failed"}
      <p class="text-sm text-destructive">
        {sheet.errorMessage || "Failed to extract problems"}
      </p>
      <Button
        variant="outline"
        size="sm"
        onclick={async () => {
          await retryExtraction({ sheetId: sheet.id });
          getSheetByPath({
            collectionPath,
            sheetSlug: resolvedSheetSlug,
          }).refresh();
        }}
      >
        <RotateCcw class="h-4 w-4 mr-2" />
        Retry
      </Button>
    {/if}
  </div>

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
    <section class="w-full max-w-4xl space-y-3">
      <div class="flex items-center justify-end">
        <Button
          variant="outline"
          size="sm"
          disabled={isAddingFiles}
          onclick={() => fileInput?.click()}
        >
          <Plus class="h-4 w-4 mr-2" />
          {isAddingFiles ? "Adding files..." : "Add files"}
        </Button>
      </div>

      {#if uploads.length > 0}
        <div class="space-y-3">
          {#each uploads as upload (upload.id)}
            <div class="flex items-center gap-4 border rounded-lg bg-card p-3">
              <div
                class="h-12 w-12 flex-shrink-0 flex items-center justify-center bg-muted rounded overflow-hidden"
              >
                {#if upload.mimeType.startsWith("image/")}
                  <img
                    src={getRawUrl(upload.id, upload.fileName)}
                    alt={upload.fileName}
                    class="h-full w-full object-cover"
                  />
                {:else}
                  <FileText class="h-6 w-6 text-muted-foreground" />
                {/if}
              </div>

              <div class="flex-grow min-w-0">
                <p class="text-sm font-medium text-foreground truncate">
                  {upload.fileName ?? `Upload ${upload.id}`}
                </p>
                <p class="text-xs text-muted-foreground">
                  {#if upload.mimeType === "application/pdf"}
                    PDF
                  {:else if upload.mimeType.startsWith("image/")}
                    Image
                  {:else}
                    File
                  {/if}
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                href={getRawUrl(upload.id, upload.fileName)}
                target="_blank"
                rel="noreferrer"
              >
                Open
              </Button>
            </div>
          {/each}
        </div>
      {:else}
        <p class="text-sm text-muted-foreground">No raw files uploaded.</p>
      {/if}
    </section>
  {/if}
</div>
