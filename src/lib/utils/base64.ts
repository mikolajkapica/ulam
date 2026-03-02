export function extractBase64FromDataUrl(dataUrl: string): string {
  const separatorIndex = dataUrl.indexOf(",");
  if (separatorIndex < 0 || separatorIndex === dataUrl.length - 1) {
    throw new Error("Malformed data URL");
  }

  return dataUrl.slice(separatorIndex + 1);
}

export function base64ToBytes(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binaryStr = "";
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binaryStr += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binaryStr);
}
