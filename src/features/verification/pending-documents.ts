import type { RiderDocumentType } from "@/data/types";

/**
 * Documents picked during registration, before a session exists.
 * Files cannot be persisted safely, so they live in memory until the rider
 * lands on the verification screen right after OTP, where they are uploaded.
 */
const pending = new Map<RiderDocumentType, File>();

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
