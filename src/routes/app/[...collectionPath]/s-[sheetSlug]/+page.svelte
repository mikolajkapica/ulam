<script lang="ts">
  import SheetHeader from "./components/sheet-header.svelte";
  import SheetUploadsSection from "./components/sheet-uploads-section.svelte";
  import { SHEET_STATE } from "$lib/features/sheets/sheet-state";
  import { extractProblems } from "$lib/features/problems/api.remote";
  import { fileToBase64, runRemoteAction, slugify } from "$lib/utils";
  import { getSheetByPath } from "$lib/features/collections/api.remote";
  import {
    getSheetUploads,
    retryExtraction,
    updateSheet,
  } from "$lib/features/sheets/api.remote";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";

  // Route params and paths
  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived(page.params.sheetSlug ?? "");

  function buildSheetPath(slug: string) {
    return collectionPath
      ? `/app/${collectionPath}/s-${slug}`
      : `/app/s-${slug}`;
  }

  const sheetPath = $derived(buildSheetPath(sheetSlug));
  const rawBaseUrl = $derived(`${sheetPath}/raw`);

  // Data requests
  const sheetRequest = $derived(getSheetByPath({ collectionPath, sheetSlug }));
  const sheet = $derived(await sheetRequest);

  const uploadsRequest = $derived(getSheetUploads({ sheetId: sheet.id }));
  const uploads = $derived(await uploadsRequest);

  // Derived view-model helpers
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

  usePollingRefresh({
    shouldPoll: () => sheet.state === SHEET_STATE.PROCESSING,
    refresh: refreshSheet,
    interval: 1500,
  });

  function refreshSheet() {
    sheetRequest.refresh();
  }

  function refreshSheetAndUploads() {
    sheetRequest.refresh();
    uploadsRequest.refresh();
  }

  // UI actions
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
</script>

<div class="w-full max-w-4xl mx-auto py-10 space-y-8">
  <SheetHeader
    sheet={sheetHeaderData}
    onRename={handleRenameSheet}
    onRetryExtraction={handleRetryExtraction}
  />

  <SheetUploadsSection {uploads} {getRawUrl} {onAddFiles} />
</div>
