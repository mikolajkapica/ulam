import { toast } from "svelte-sonner";
import { SHEET_STATE } from "$lib/features/sheets/sheet-state";
import { createSheet, updateSheetState } from "$lib/features/sheets/api.remote";
import { extractProblems } from "$lib/features/problems/api.remote";
import { fileToBase64 } from "$lib/utils";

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

  const baseNames = files.map((file) => file.name.replace(/\.[^/.]+$/, ""));
  const sheetName =
    baseNames.length === 1 ? baseNames[0] : `${baseNames.join(" + ")}`;
  const sheetId = crypto.randomUUID();

  // Create sheet in processing state
  try {
    await createSheet({
      id: sheetId,
      name: sheetName,
      collectionId,
      state: SHEET_STATE.PROCESSING,
      createdAt: Date.now(),
    });
  } catch (error) {
    console.error("Error creating sheet:", error);
    toast.error("Failed to create sheet. Please try again.");
    return;
  }

  // Start extraction for each file in order to avoid race conditions
  try {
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
    console.error("Error extracting problems:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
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
