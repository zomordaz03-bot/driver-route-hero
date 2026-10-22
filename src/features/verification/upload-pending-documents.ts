import { submitSelfieVerification, uploadDocument } from "@/data/api/rider-api";
import { clearPendingSelfie, getPendingSelfie, listPendingDocuments, setPendingDocument } from "./pending-documents";

let running: Promise<{ uploaded: number; failed: number }> | null = null;

/** Keep failed files queued; a navigation/remount must not lose or duplicate uploads. */
export function uploadPendingDocuments(): Promise<{ uploaded: number; failed: number }> {
  if (running) return running;
  running = (async () => {
    let uploaded = 0;
    let failed = 0;
    for (const { type, file } of listPendingDocuments()) {
      if (type === "selfie") continue;
      try {
        await uploadDocument(type, file);
        setPendingDocument(type, null);
        uploaded += 1;
      } catch { failed += 1; }
    }
    const selfie = getPendingSelfie();
    if (selfie) {
      try {
        if (await submitSelfieVerification(selfie)) {
          clearPendingSelfie();
          setPendingDocument("selfie", null);
          uploaded += 1;
        } else { failed += 1; }
      } catch { failed += 1; }
    }
    return { uploaded, failed };
  })().finally(() => { running = null; });
  return running;
}