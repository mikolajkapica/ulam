<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { getSheetByPath } from "$lib/features/collections/api.remote";
  import {
    extractProblems,
    getProblemTitlesForSheet,
  } from "$lib/features/problems/api.remote";
  import {
    getSheetUploads,
    retryExtraction,
    updateSheet,
  } from "$lib/features/sheets/api.remote";
  import {
    SHEET_STATE,
    type SheetState,
  } from "$lib/features/sheets/sheet-state";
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
    state: SheetState;
    collectionId: string | null;
    errorMessage: string | null;
    problemCount: number;
  };

  type UploadModel = {
    id: string;
    mimeType: string;
    fileName: string | null;
  };

  const sheetRequest = $derived(getSheetByPath({ collectionPath, sheetSlug }));
  const sheet = $derived((await sheetRequest) as SheetModel);
  const sheetProgressRequest = $derived(
    sheet ? getProblemTitlesForSheet(sheet.id) : null,
  );
  const sheetProgress = $derived(
    sheetProgressRequest ? await sheetProgressRequest : null,
  );
  const effectiveSheetState = $derived(
    sheetProgress?.sheetState ?? sheet?.state ?? null,
  );
  const uploadsRequest = $derived(
    sheet ? getSheetUploads({ sheetId: sheet.id }) : null,
  );
  const sheetForHeader = $derived(
    sheet
      ? {
          ...sheet,
          state: effectiveSheetState ?? sheet.state,
          problemCount: sheetProgress?.problems.length ?? sheet.problemCount,
        }
      : null,
  );
  const uploads = $derived(
    (Array.isArray(await uploadsRequest)
      ? await uploadsRequest
      : []) as UploadModel[],
  );
  const rawBaseUrl = $derived(
    collectionPath
      ? `/app/${collectionPath}/s-${sheetSlug}/raw`
      : `/app/s-${sheetSlug}/raw`,
  );
  const showUploads = $derived(!problemId);
  const shouldPollUploads = $derived(
    showUploads &&
      effectiveSheetState === SHEET_STATE.PROCESSING &&
      uploads.length === 0,
  );

  const getRawUrl = (uploadId: string, fileName: string | null) =>
    `${rawBaseUrl}/${encodeURIComponent(fileName ?? `upload-${uploadId}`)}?id=${uploadId}`;

  function refreshUploads() {
    uploadsRequest?.refresh();
  }

  usePollingRefresh({
    shouldPoll: () => shouldPollUploads,
    refresh: refreshUploads,
    interval: 1500,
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
      sheetProgressRequest?.refresh();
      sheetRequest.refresh();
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
    sheetProgressRequest?.refresh();
    sheetRequest.refresh();
  }
</script>

{#if sheetForHeader}
  <div class="w-full max-w-4xl mx-auto py-10 space-y-8">
    <SheetHeader
      sheet={sheetForHeader}
      onRename={handleRenameSheet}
      onRetryExtraction={handleRetryExtraction}
    />

    {#if showUploads}
      <SheetUploadsSection {uploads} {getRawUrl} onAddFiles={handleAddFiles} />
    {/if}
  </div>
{/if}


