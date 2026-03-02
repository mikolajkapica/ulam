import { toast } from "svelte-sonner";
import { createSheet, updateSheetState } from "$lib/features/sheets/api.remote";
import { extractProblems } from "$lib/features/problems/api.remote";
import { fileToBase64 } from "$lib/utils/base64-browser";
import { SHEET_STATE } from "$lib/domain";

function buildSheetName(files: File[]) {
  const baseNames = files.map((file) => file.name.replace(/\.[^/.]+$/, ""));
  return baseNames.length === 1 ? baseNames[0] : `${baseNames.join(" + ")}`;
}

function normalizeErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown error";
}

export async function handleUpload({
  files,
  collectionId,
}: {
  files: File[];
  collectionId: string;
}) {
  if (files.length === 0) {
    return;
  }

  const sheetId = crypto.randomUUID();
  const sheetName = buildSheetName(files);
  let sheetCreated = false;

  try {
    await createSheet({
      id: sheetId,
      name: sheetName,
      collectionId,
      state: SHEET_STATE.PROCESSING,
      createdAt: Date.now(),
    });
    sheetCreated = true;

    for (const [index, file] of files.entries()) {
      const base64 = await fileToBase64(file);
      await extractProblems({
        sheetId,
        fileData: base64,
        mimeType: file.type,
        fileName: file.name,
        processAfterUpload: index === files.length - 1,
      });
    }
  } catch (error) {
    const errorMessage = normalizeErrorMessage(error);

    if (!sheetCreated) {
      console.error("Error creating sheet:", error);
      toast.error("Failed to create sheet. Please try again.");
      return;
    }

    console.error("Error extracting problems:", error);
    await updateSheetState({
      id: sheetId,
      state: SHEET_STATE.FAILED,
      errorMessage,
    });
    toast.error(
      "Failed to extract problems from the uploaded files. Please try again.",
    );
  }
}
