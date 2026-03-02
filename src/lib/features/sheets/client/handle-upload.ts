import { toast } from "svelte-sonner";
import { uploadSheet } from "$lib/features/sheets/api.remote";
import { fileToBase64 } from "$lib/utils/base64-browser";

async function encodeUploadFiles(files: File[]) {
  return Promise.all(
    files.map(async (file) => ({
      fileData: await fileToBase64(file),
      mimeType: file.type,
      fileName: file.name,
    })),
  );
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

  try {
    const encodedFiles = await encodeUploadFiles(files);
    await uploadSheet({
      collectionId,
      files: encodedFiles,
    });
  } catch (error) {
    console.error("Error uploading sheet:", error);
    toast.error(
      "Failed to extract problems from the uploaded files. Please try again.",
    );
  }
}
