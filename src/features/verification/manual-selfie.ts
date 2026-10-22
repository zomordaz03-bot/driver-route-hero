import type { SelfieSubmission } from "@/data/api/rider-api";

export type SelfiePhoto = { blob: Blob; dataUrl: string };

/** Capturing a photo is submission evidence, never identity approval. */
export function manualSelfieSubmission(photo: SelfiePhoto): SelfieSubmission {
  return {
    sessionId: crypto.randomUUID(),
    challenge: "single_photo_manual_review",
    reviewMode: "manual",
    confidence: 0,
    matchedDocuments: false,
    fingerprint: { captureMode: "single_photo", capturedAt: new Date().toISOString() },
    frames: [photo.dataUrl],
  };
}