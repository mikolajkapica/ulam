<script lang="ts">
  import SheetHeader from "./components/sheet-header.svelte";
  import SheetUploadsSection from "./components/sheet-uploads-section.svelte";
  import { SHEET_STATE } from "$lib/features/sheets/sheet-state";
  import {
    extractProblems,
    getProblemTitlesForSheet,
  } from "$lib/features/problems/api.remote";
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

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived.by(() => {
    const slug = page.params.sheetSlug;
    if (!slug) {
      throw new Error("Missing sheet slug in URL parameters");
    }
    return slug;
  });

  const sheetRequest = $derived(getSheetByPath({ collectionPath, sheetSlug }));
  const sheet = $derived(await sheetRequest);

  const problemTitlesRequest = $derived(getProblemTitlesForSheet(sheet.id));
  const problemTitles = $derived(await problemTitlesRequest);

  const uploadsRequest = $derived(getSheetUploads({ sheetId: sheet.id }));
  const uploads = $derived(await uploadsRequest);

  const rawBaseUrl = $derived(
    collectionPath
      ? `/app/${collectionPath}/s-${sheetSlug}/raw`
      : `/app/s-${sheetSlug}/raw`,
  );
  const getRawUrl = (uploadId: string, fileName: string | null) =>
    `${rawBaseUrl}/${encodeURIComponent(fileName ?? `upload-${uploadId}`)}?id=${uploadId}`;

  usePollingRefresh({
    shouldPoll: () => problemTitles.sheetState === SHEET_STATE.PROCESSING,
    refresh: () => uploadsRequest.refresh(),
    interval: 1500,
  });

  function refreshSheetData() {
    uploadsRequest.refresh();
    problemTitlesRequest.refresh();
    sheetRequest.refresh();
  }

  async function onAddFiles(files: FileList | null) {
    if (!sheet || !files || files.length === 0) {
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
      refresh: refreshSheetData,
    });
  }

  async function handleRenameSheet(newName: string): Promise<boolean> {
    if (!sheet) {
      return false;
    }

    const trimmedName = newName.trim();
    if (!trimmedName || trimmedName === sheet.name) {
      return true;
    }

    const result = await runRemoteAction({
      action: () =>
        updateSheet({
          id: sheet.id,
          newName: trimmedName,
        }),
      errorMessage: "Failed to rename sheet.",
      successMessage: "Sheet renamed successfully.",
    });

    if (result === null) {
      return false;
    }

    const newSlug = slugify(trimmedName);
    const newPath = collectionPath
      ? `/app/${collectionPath}/s-${newSlug}`
      : `/app/s-${newSlug}`;
    await goto(newPath, { invalidateAll: true });
    return true;
  }

  async function handleRetryExtraction() {
    if (!sheet) {
      return;
    }

    await runRemoteAction({
      action: () =>
        retryExtraction({
          sheetId: sheet.id,
        }),
      errorMessage: "Failed to retry extraction.",
      refresh: refreshSheetData,
    });
  }
</script>

<div class="w-full max-w-4xl mx-auto py-10 space-y-8">
  <SheetHeader
    sheet={{
      id: sheet.id,
      name: sheet.name,
      errorMessage: sheet.errorMessage,
      state: problemTitles.sheetState,
      problemCount: sheet.problemCount,
    }}
    onRename={handleRenameSheet}
    onRetryExtraction={handleRetryExtraction}
  />

  <SheetUploadsSection {uploads} {getRawUrl} {onAddFiles} />
</div>
