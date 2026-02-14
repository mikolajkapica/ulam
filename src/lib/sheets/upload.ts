import { toast } from "svelte-sonner";
import { createSheet, updateSheetState } from "./api.remote";
import { extractProblems } from "@/problems/api.remote";
import { fileToBase64 } from "@/utils";

export async function handleUpload({
  files,
  collectionId,
}: {
  files: File[];
  collectionId: string;
}) {
  const sheetName = files[0].name.replace(/\.[^/.]+$/, "");
  const sheetId = crypto.randomUUID();

  // Create sheet in processing state
  try {
    await createSheet({
      id: sheetId,
      name: sheetName,
      collectionId,
      state: "processing",
      createdAt: Date.now(),
    });
  } catch (error) {
    console.error("Error creating sheet:", error);
    toast.error("Failed to create sheet. Please try again.");
    return;
  }

  // Start extraction for each file
  try {
    await Promise.all(
      files.map(async (file) => {
        const base64 = await fileToBase64(file);
        return extractProblems({
          sheetId,
          fileData: base64,
          mimeType: file.type,
          fileName: file.name,
        });
      }),
    );
  } catch (error) {
    console.error("Error extracting problems:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    await updateSheetState({
      id: sheetId,
      state: "failed",
      errorMessage,
    });
    toast.error(
      "Failed to extract problems from the uploaded files. Please try again.",
    );
  }
}
