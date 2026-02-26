<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { getSheetByPath } from "$lib/features/collections/api.remote";
  import { extractProblems } from "$lib/features/problems/api.remote";
  import {
    getSheetUploads,
    retryExtraction,
    updateSheet,
  } from "$lib/features/sheets/api.remote";
  import { fileToBase64, slugify } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import { toast } from "svelte-sonner";
  import SheetHeader from "./components/sheet-header.svelte";
  import SheetUploadsSection from "./components/sheet-uploads-section.svelte";

  const collectionPath = $derived(page.params.collectionPath || "");
  const sheetSlug = $derived(page.params.sheetSlug!);
  const problemId = $derived(page.params.problemId);

  type SheetModel = {
    id: string;
    name: string;
    slug: string;
    state: string;
    collectionId: string | null;
    errorMessage: string | null;
    problemCount: number;
  };

  type UploadModel = {
    id: string;
    mimeType: string;
    fileName: string | null;
  };

  const pageData = $derived(
    await (async () => {
      const sheet = await getSheetByPath({ collectionPath, sheetSlug });
      const uploads = await getSheetUploads({ sheetId: sheet.id });
      return { sheet, uploads };
    })(),
  );
  const sheet = $derived((pageData?.sheet ?? null) as SheetModel | null);
  const uploads = $derived(
    (Array.isArray(pageData?.uploads) ? pageData.uploads : []) as UploadModel[],
  );
  const rawBaseUrl = $derived(
    collectionPath
      ? `/app/${collectionPath}/s-${sheetSlug}/raw`
      : `/app/s-${sheetSlug}/raw`,
  );
  const showUploads = $derived(!problemId);

  const getRawUrl = (uploadId: string, fileName: string | null) =>
    `${rawBaseUrl}/${encodeURIComponent(fileName ?? `upload-${uploadId}`)}?id=${uploadId}`;

  function refreshUploads() {
    if (!sheet) {
      return;
    }

    getSheetUploads({ sheetId: sheet.id }).refresh();
  }

  usePollingRefresh({
    shouldPoll: () => showUploads && sheet?.state === "processing",
    refresh: refreshUploads,
  });

  async function handleAddFiles(files: FileList | null) {
    if (!sheet || !files || files.length === 0) {
      return;
    }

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
      refreshUploads();
      getSheetByPath({ collectionPath, sheetSlug }).refresh();
    } catch (error) {
      console.error("Error adding files to sheet:", error);
      toast.error("Failed to add files to sheet. Please try again.");
    }
  }

  async function handleRenameSheet(newName: string): Promise<boolean> {
    if (!sheet) {
      return false;
    }

    const trimmedName = newName.trim();
    if (!trimmedName || trimmedName === sheet.name) {
      return true;
    }

    try {
      await updateSheet({
        id: sheet.id,
        oldCollectionId: sheet.collectionId,
        newName: trimmedName,
      });
      toast.success("Sheet renamed successfully.");

      const newSlug = slugify(trimmedName);
      const newPath = collectionPath
        ? `/app/${collectionPath}/s-${newSlug}`
        : `/app/s-${newSlug}`;
      goto(newPath, { invalidateAll: true });
      return true;
    } catch (error) {
      console.error("Error renaming sheet:", error);
      toast.error("Failed to rename sheet.");
      return false;
    }
  }

  async function handleRetryExtraction() {
    if (!sheet) {
      return;
    }

    await retryExtraction({ sheetId: sheet.id });
    refreshUploads();
    getSheetByPath({ collectionPath, sheetSlug }).refresh();
  }
</script>

{#if sheet}
  <div class="w-full max-w-4xl mx-auto py-10 space-y-8">
    <SheetHeader
      {sheet}
      onRename={handleRenameSheet}
      onRetryExtraction={handleRetryExtraction}
    />

    {#if showUploads}
      <SheetUploadsSection {uploads} {getRawUrl} onAddFiles={handleAddFiles} />
    {/if}
  </div>
{/if}



