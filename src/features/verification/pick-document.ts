/**
 * Opens the device file picker for a document upload (photo or PDF).
 * Prefers the File System Access API so we can distinguish "user cancelled"
 * from "file/photo permission denied" and tell the caller — the fallback is a
 * classic hidden <input type="file"> click.
 */

export type PickDocumentResult =
  | { status: "picked"; file: File }
  | { status: "cancelled" }
  | { status: "denied" };

const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

export async function pickDocumentFromDevice(): Promise<PickDocumentResult> {
  type PickerResult = Array<{ getFile: () => Promise<File> }>;
  const picker = (window as unknown as { showOpenFilePicker?: (o: unknown) => Promise<PickerResult> })
    .showOpenFilePicker;
  if (!picker) return { status: "cancelled" }; // caller uses the input fallback
  try {
    const handles = await picker({
      multiple: false,
      types: [
        {
          description: "صورة أو ملف PDF",
          accept: {
            "image/*": [".jpg", ".jpeg", ".png", ".webp"],
            "application/pdf": [".pdf"],
          },
        },
      ],
    });
    const file = handles[0] ? await handles[0].getFile() : null;
    if (!file) return { status: "cancelled" };
    return { status: "picked", file };
  } catch (err) {
    const name = (err as DOMException)?.name ?? "";
    if (name === "AbortError") return { status: "cancelled" };
    // NotAllowedError / SecurityError → the device blocked file access.
    return { status: "denied" };
  }
}

export const DOCUMENT_ACCEPT = ACCEPT;
