import { extractBase64FromDataUrl } from "$lib/utils/base64";

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Unable to read file as data URL"));
        return;
      }

      try {
        resolve(extractBase64FromDataUrl(reader.result));
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = () => {
      reject(reader.error ?? new Error("Failed to read file"));
    };

    reader.readAsDataURL(file);
  });
}
