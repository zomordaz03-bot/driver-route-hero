import type { RiderDocumentType } from "@/data/types";
import type { SelfieSubmission } from "@/data/api/rider-api";

/**
 * Documents picked during registration, before a session exists.
 * Files cannot be persisted safely, so they live in memory until the rider
 * lands on the verification screen right after OTP, where they are uploaded.
 */
const pending = new Map<RiderDocumentType, File>();
let pendingSelfie: SelfieSubmission | null = null;

export function setPendingSelfie(value: SelfieSubmission): void { pendingSelfie = value; }
export function getPendingSelfie(): SelfieSubmission | null { return pendingSelfie; }
export function clearPendingSelfie(): void { pendingSelfie = null; }
export function clearPendingRegistration(): void { pending.clear(); pendingSelfie = null; }

export function setPendingDocument(type: RiderDocumentType, file: File | null): void {
  if (file) pending.set(type, file);
  else pending.delete(type);
}

export function getPendingDocument(type: RiderDocumentType): File | null {
  return pending.get(type) ?? null;
}

export function listPendingDocuments(): { type: RiderDocumentType; file: File }[] {
  return [...pending.entries()].map(([type, file]) => ({ type, file }));
}

export function takePendingDocuments(): { type: RiderDocumentType; file: File }[] {
  const items = listPendingDocuments();
  pending.clear();
  return items;
}
