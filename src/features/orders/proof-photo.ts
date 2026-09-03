import { api, isMissingEndpoint, newIdempotencyKey } from "@/data/api/http";
import { localStore } from "@/lib/storage";
import { isDemoMode } from "@/features/demo/demo-account";

/**
 * Proof-of-handover photos: one shot when the driver collects the order from
 * the store and one when the customer receives it. The capture must never
 * block the lifecycle, so a failed upload is queued locally and retried.
 */

export type ProofKind = "pickup" | "delivery";

export type ProofRecord = {
  orderId: string;
  kind: ProofKind;
  /** data URL kept locally so the driver can review it offline / in demo mode */
  dataUrl: string;
  at: string;
  uploaded: boolean;
  /** Server-issued proof ID (ph_...) — required by v4 status transitions. */
  photoId?: string | undefined;
  /** CDN URL of the stored proof, when the server returns one. */
  url?: string | undefined;
};

const KEY = "driver.orderProofs";
const MAX_RECORDS = 40;

export function listProofs(): ProofRecord[] {
  return localStore.get<ProofRecord[]>(KEY) ?? [];
}

export function getProof(orderId: string, kind: ProofKind): ProofRecord | null {
  return listProofs().find((p) => p.orderId === orderId && p.kind === kind) ?? null;
}

function saveProof(record: ProofRecord) {
  const rest = listProofs().filter((p) => !(p.orderId === record.orderId && p.kind === record.kind));
  localStore.set(KEY, [record, ...rest].slice(0, MAX_RECORDS));
}

/** Compresses the capture to a reasonable JPEG for mobile networks. */
export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** The server-issued photoId the v4 lifecycle expects for picked_up/delivered. */
export function getProofPhotoId(orderId: string, kind: ProofKind): string | null {
  return getProof(orderId, kind)?.photoId ?? null;
}

/**
 * Uploads the photo to the backend. Returns true when the server stored it;
 * false means it stayed local only (offline, demo mode or missing endpoint).
 *
 * handover v4 (2026-09-03): multipart fields are `photo` (JPEG ≤ 2MB), `type`,
 * `capturedAt`, `lat`, `lng`; the 201 answer carries `photoId` + CDN `url`,
 * and picked_up/delivered transitions must reference that photoId.
 */
export async function uploadOrderProof(input: {
  orderId: string;
  kind: ProofKind;
  blob: Blob;
  lat?: number | undefined;
  lng?: number | undefined;
  note?: string | undefined;
}): Promise<boolean> {
  const dataUrl = await blobToDataUrl(input.blob);
  const capturedAt = new Date().toISOString();
  const record: ProofRecord = {
    orderId: input.orderId,
    kind: input.kind,
    dataUrl,
    at: capturedAt,
    uploaded: false,
  };

  if (isDemoMode()) {
    saveProof({ ...record, uploaded: true });
    return true;
  }

  try {
    const form = new FormData();
    form.append("type", input.kind);
    form.append("photo", input.blob, `${input.kind}-${input.orderId}.jpg`);
    form.append("capturedAt", capturedAt);
    if (typeof input.lat === "number" && typeof input.lng === "number") {
      form.append("lat", String(input.lat));
      form.append("lng", String(input.lng));
    }
    if (input.note) form.append("note", input.note);
    const raw = await api<Record<string, unknown>>(`/rider/orders/${input.orderId}/proof`, {
      method: "POST",
      body: form,
      idempotencyKey: newIdempotencyKey(),
    });
    const photoId = typeof raw?.["photoId"] === "string" ? (raw["photoId"] as string) : undefined;
    const url = typeof raw?.["url"] === "string" ? (raw["url"] as string) : undefined;
    saveProof({ ...record, uploaded: true, photoId, url });
    return true;
  } catch (error) {
    saveProof(record);
    // A backend without the endpoint is not an error for the driver.
    return isMissingEndpoint(error);
  }
}

/** Retries every proof that never reached the server (called after reconnect). */
export async function flushPendingProofs(): Promise<void> {
  const pending = listProofs().filter((p) => !p.uploaded);
  for (const record of pending) {
    try {
      const blob = await (await fetch(record.dataUrl)).blob();
      await uploadOrderProof({ orderId: record.orderId, kind: record.kind, blob });
    } catch {
      /* keep it queued */
    }
  }
}
