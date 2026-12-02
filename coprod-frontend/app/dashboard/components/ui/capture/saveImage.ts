export type SaveImageStatus = "saved" | "downloaded" | "cancelled";

interface SaveFilePickerHandle {
  createWritable: () => Promise<{
    write: (data: Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

interface WindowWithSavePicker {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{ description: string; accept: Record<string, string[]> }>;
  }) => Promise<SaveFilePickerHandle>;
}

/**
 * Enregistre un PNG : sélecteur de dossier natif quand il existe (Chrome/Edge, contexte sécurisé),
 * sinon téléchargement classique.
 */
export async function saveImageBlob(blob: Blob, suggestedName: string): Promise<SaveImageStatus> {
  const win = window as unknown as WindowWithSavePicker;
  if (typeof win.showSaveFilePicker === "function" && window.isSecureContext) {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName,
        types: [{ description: "Image PNG Haute Définition", accept: { "image/png": [".png"] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return "saved";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = suggestedName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return "downloaded";
}

export const canCopyImage = () =>
  typeof window !== "undefined" &&
  window.isSecureContext &&
  typeof ClipboardItem !== "undefined" &&
  typeof navigator.clipboard?.write === "function";

export const captureFileName = (...parts: Array<string | number | null | undefined>) => {
  const stamp = new Date().toISOString().slice(0, 10);
  const slug = parts
    .filter((p) => p !== null && p !== undefined && `${p}`.trim() !== "")
    .map((p) =>
      `${p}`
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/[^A-Za-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .toUpperCase()
    )
    .join("_");
  return `COPROD_${slug}_${stamp}.png`;
};
