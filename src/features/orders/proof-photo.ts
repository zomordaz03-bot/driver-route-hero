import { validLiveCapture, type LiveProofCapture } from "./live-proof-capture";
import { api, newIdempotencyKey } from "@/data/api/http";
import { localStore } from "@/lib/storage";
import { isDemoMode } from "@/features/demo/demo-account";
import { proofVault } from "./proof-vault";

/**
 * Proof-of-handover photos: one shot when the driver collects the order from
 * the store and one when the customer receives it. The capture must never
 * be confirmed server-side before handover; a failed upload is kept on the phone
 * (photo of the order itself, not the customer) and re-sent, even after a restart.
 */

export type ProofKind = "pickup" | "delivery";

export type ProofRecord = {
  orderId: string;
  kind: ProofKind;
  /** Pending image: in memory and in the on-device vault until the server confirms it. */
  dataUrl: string;
  at: string;
  captureSource?: "live_camera" | undefined;
  accuracy?: number | undefined;
  uploaded: boolean;
  /** Server-issued proof ID (ph_...) — required by v4 status transitions. */
  photoId?: string | undefined;
  /** CDN URL of the stored proof, when the server returns one. */
  url?: string | undefined;
  idempotencyKey?: string | undefined;
  lat?: number | undefined;
  lng?: number | undefined;
  note?: string | undefined;
};

const KEY = "driver.orderProofs";
const MAX_RECORDS = 40;
const pendingImages = new Map<string, ProofRecord>();
const proofListeners = new Set<() => void>();
let proofVersion = 0;

function proofsChanged() {
  proofVersion += 1;
  for (const listener of proofListeners) listener();
}

/** Lets screens redraw when a queued photo reaches the server in the background. */
export function subscribeProofs(listener: () => void) {
  proofListeners.add(listener);
  return () => { proofListeners.delete(listener); };
}

export function proofsVersion() {
  return proofVersion;
}

/** A photo older than this belongs to an order that is long over. */
export const PENDING_PROOF_MAX_AGE_MS = 48 * 60 * 60 * 1000;

function isStoredProof(value: unknown): value is ProofRecord {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return typeof r["orderId"] === "string" && (r["kind"] === "pickup" || r["kind"] === "delivery") &&
    typeof r["dataUrl"] === "string" && r["dataUrl"].startsWith("data:image/") && typeof r["at"] === "string";
}

/**
 * Brings back photos saved before the app was closed. Returns how many are
 * waiting again; stale or already-confirmed ones are dropped from the phone.
 */
export async function restorePendingProofs(now = Date.now()): Promise<number> {
  const stored = await proofVault.all().catch(() => []);
  let restored = 0;
  for (const value of stored) {
    if (!isStoredProof(value)) continue;
    const key = `${value.orderId}:${value.kind}`;
    const age = now - Date.parse(value.at);
    const confirmed = getProof(value.orderId, value.kind)?.uploaded === true;
    if (confirmed || !(age <= PENDING_PROOF_MAX_AGE_MS)) { void proofVault.remove(key); continue; }
    if (pendingImages.has(key)) continue;
    pendingImages.set(key, { ...value, uploaded: false });
    restored += 1;
  }
  if (restored > 0) proofsChanged();
  return restored;
}

/** Live photos still waiting for a connection. */
export function pendingProofs(): ProofRecord[] {
  return [...pendingImages.values()].filter((p) => !p.uploaded && !!p.dataUrl);
}

export function clearOrderProofs() {
  pendingImages.clear();
  void proofVault.clear();
  localStore.remove(KEY);
  proofsChanged();
}

export function listProofs(): ProofRecord[] {
  const records = localStore.get<ProofRecord[]>(KEY) ?? [];
  // Remove legacy persisted images, retaining only server confirmation metadata.
  const confirmed = records.filter((p) => p.uploaded).map((p) => ({ ...p, dataUrl: "" }));
  localStore.set(KEY, confirmed);
  return [...pendingImages.values(), ...confirmed];
}

export function getProof(orderId: string, kind: ProofKind): ProofRecord | null {
  return listProofs().find((p) => p.orderId === orderId && p.kind === kind) ?? null;
}

function saveProof(record: ProofRecord) {
  const rest = listProofs().filter((p) => !(p.orderId === record.orderId && p.kind === record.kind));
  const key = `${record.orderId}:${record.kind}`;
  if (record.uploaded) { pendingImages.delete(key); void proofVault.remove(key); }
  else { pendingImages.set(key, record); void proofVault.save(key, record); }
  localStore.set(KEY, [record, ...rest].filter((p) => p.uploaded).map((p) => ({ ...p, dataUrl: "" })).slice(0, MAX_RECORDS));
  proofsChanged();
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
  capturedAt?: string | undefined;
  captureSource?: "live_camera" | undefined;
  accuracy?: number | undefined;
}): Promise<boolean> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(input.blob.type) || input.blob.size > 2 * 1024 * 1024) {
    throw new Error("الصورة لازم تكون JPEG أو PNG أو WebP وحجمها لا يزيد عن 2 ميجابايت");
  }
  const dataUrl = await blobToDataUrl(input.blob);
  const previous = getProof(input.orderId, input.kind);
  const retry = previous?.dataUrl === dataUrl && !previous.uploaded ? previous : null;
  const capturedAt = retry?.at ?? input.capturedAt;
  const capture = { capturedAt, lat: retry?.lat ?? input.lat, lng: retry?.lng ?? input.lng, accuracy: retry?.accuracy ?? input.accuracy, captureSource: retry?.captureSource ?? input.captureSource };
  if (typeof capture.capturedAt !== "string" || typeof capture.lat !== "number" || typeof capture.lng !== "number" || typeof capture.accuracy !== "number" || capture.captureSource !== "live_camera" || !validLiveCapture(capture as LiveProofCapture)) {
    throw new Error("إثبات الطلب يحتاج تصوير حي مع الوقت وموقع GPS؛ افتح الكاميرا وأعد التصوير");
  }
  const record: ProofRecord = {
    orderId: input.orderId,
    kind: input.kind,
    dataUrl,
    at: capture.capturedAt,
    captureSource: "live_camera",
    accuracy: capture.accuracy,
    uploaded: false,
    idempotencyKey: retry?.idempotencyKey ?? newIdempotencyKey(),
    lat: retry?.lat ?? input.lat,
    lng: retry?.lng ?? input.lng,
    note: retry?.note ?? input.note,
  };

  if (isDemoMode()) {
    saveProof({ ...record, uploaded: true });
    return true;
  }

  try {
    const form = new FormData();
    form.append("type", input.kind);
    form.append("photo", input.blob, `${input.kind}-${input.orderId}.jpg`);
    form.append("capturedAt", record.at);
    form.append("captureSource", "live_camera");
    form.append("accuracy", String(record.accuracy));
    if (typeof record.lat === "number" && typeof record.lng === "number") {
      form.append("lat", String(record.lat));
      form.append("lng", String(record.lng));
    }
    if (record.note) form.append("note", record.note);
    const raw = await api<Record<string, unknown>>(`/rider/orders/${input.orderId}/proof`, {
      method: "POST",
      body: form,
      idempotencyKey: record.idempotencyKey ?? newIdempotencyKey(),
    });
    const photoId = typeof raw?.["photoId"] === "string" ? (raw["photoId"] as string).trim() : undefined;
    const url = typeof raw?.["url"] === "string" ? (raw["url"] as string) : undefined;
    if (!photoId) {
      saveProof(record);
      return false;
    }
    saveProof({ ...record, dataUrl: "", uploaded: true, photoId, url });
    return true;
  } catch (error) {
    saveProof(record);
    return false;
  }
}

/** Retries every proof that never reached the server (called after reconnect). */
export async function flushPendingProofs(): Promise<number> {
  let sent = 0;
  for (const record of pendingProofs()) {
    if (await retryPendingProof(record.orderId, record.kind).catch(() => false)) sent += 1;
  }
  return sent;
}

/** Re-sends the kept live photo with its original time, GPS and key — no re-shoot. */
export async function retryPendingProof(orderId: string, kind: ProofKind): Promise<boolean> {
  const record = getProof(orderId, kind);
  if (!record || record.uploaded || !record.dataUrl) return record?.uploaded === true;
  const blob = await (await fetch(record.dataUrl)).blob();
  return uploadOrderProof({ orderId, kind, blob, capturedAt: record.at, lat: record.lat, lng: record.lng, accuracy: record.accuracy, captureSource: record.captureSource, note: record.note });
}
