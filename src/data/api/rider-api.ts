import { api, isMissingEndpoint, newIdempotencyKey, setReauthToken } from "./http";
import { fromPiasters } from "./mappers";
import type {
  PricingConfig,
  RiderDocument,
  RiderDocumentType,
  RiderSession,
} from "@/data/types";

/**
 * Backend v2 surfaces that live outside the core DataSource contract:
 * re-authentication, documents, location pings, pricing, sessions, account
 * deletion, support and notification preferences.
 * Every call degrades gracefully when the endpoint is not deployed.
 */

/* ------------------------------- re-auth -------------------------------- */

/** Exchanges an OTP for a short-lived X-Reauth-Token used by sensitive calls. */
export async function reauthenticate(code: string): Promise<boolean> {
  const data = await api<{ reauthToken?: string; expiresIn?: number }>("/auth/reauth", {
    method: "POST",
    body: JSON.stringify({ method: "otp", code }),
  });
  if (!data?.reauthToken) return false;
  setReauthToken(data.reauthToken, data.expiresIn ?? 300);
  return true;
}

/* ------------------------------ documents ------------------------------- */

export const REQUIRED_DOCUMENTS: RiderDocumentType[] = [
  "national_id_front",
  "national_id_back",
  "driving_license",
  "vehicle_license",
  "drug_test",
  "criminal_record",
  "selfie",
];

export async function listDocuments(): Promise<RiderDocument[] | null> {
  try {
    const raw = await api<unknown>("/rider/documents");
    const items = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as { items?: unknown })?.items)
        ? ((raw as { items: unknown[] }).items)
        : null;
    if (!items) return null;
    return (items as Record<string, unknown>[]).map((item) => ({
      type: item["type"] as RiderDocumentType,
      status: (item["status"] ?? "missing") as RiderDocument["status"],
      url: typeof item["url"] === "string" ? (item["url"] as string) : undefined,
      rejectionReason:
        typeof item["rejectionReason"] === "string"
          ? (item["rejectionReason"] as string)
          : undefined,
      expiresAt: typeof item["expiresAt"] === "string" ? (item["expiresAt"] as string) : undefined,
      updatedAt: typeof item["updatedAt"] === "string" ? (item["updatedAt"] as string) : undefined,
    }));
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

export async function uploadDocument(type: RiderDocumentType, file: File): Promise<void> {
  const form = new FormData();
  form.append("type", type);
  form.append("file", file);
  await api("/rider/documents", { method: "POST", body: form });
}

export async function uploadAvatar(file: File): Promise<string | null> {
  const form = new FormData();
  form.append("file", file);
  const data = await api<{ avatarUrl?: string }>("/rider/profile/avatar", {
    method: "POST",
    body: form,
  });
  return data?.avatarUrl ?? null;
}

/* ------------------------------- location ------------------------------- */

export type LocationPing = {
  lat: number;
  lng: number;
  orderId?: string | undefined;
  heading?: number | undefined;
  speed?: number | undefined;
  accuracy?: number | undefined;
  batteryLevel?: number | undefined;
  at?: string | undefined;
};

/**
 * Fire-and-forget position ping. The backend fans it out to the customer app,
 * so a dropped ping must never break navigation — it is queued instead.
 * Returns false when the ping did not reach the server.
 */
export async function sendLocation(ping: LocationPing): Promise<boolean> {
  try {
    await api("/rider/location", { method: "POST", body: JSON.stringify(ping) });
    return true;
  } catch (error) {
    // A backend without the endpoint should not build an endless queue.
    return isMissingEndpoint(error);
  }
}

/** Buffered pings flushed after an offline window. */
export async function sendLocationBatch(points: LocationPing[]): Promise<boolean> {
  if (points.length === 0) return true;
  try {
    await api("/rider/location/batch", { method: "POST", body: JSON.stringify({ points }) });
    return true;
  } catch (error) {
    return isMissingEndpoint(error);
  }
}

/* -------------------------------- pricing ------------------------------- */

export async function getPricing(): Promise<PricingConfig | null> {
  try {
    const raw = await api<Record<string, unknown>>("/rider/pricing");
    if (!raw || typeof raw["baseFee"] === "undefined") return null;
    return {
      baseFee: fromPiasters(raw["baseFee"]),
      perKmRate: fromPiasters(raw["perKmRate"]),
      minCompensation: fromPiasters(raw["minCompensation"]),
      cancelCompensationRate: Number(raw["cancelCompensationRate"] ?? 0.5),
      currency: String(raw["currency"] ?? "EGP"),
    };
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

/* ------------------------------- sessions ------------------------------- */

export async function listSessions(): Promise<RiderSession[] | null> {
  try {
    const raw = await api<unknown>("/rider/sessions");
    const items = Array.isArray(raw) ? raw : (raw as { items?: unknown[] })?.items;
    if (!Array.isArray(items)) return null;
    return (items as Record<string, unknown>[]).map((item) => ({
      id: String(item["id"] ?? item["_id"] ?? ""),
      device: String(item["device"] ?? "—"),
      ip: typeof item["ip"] === "string" ? (item["ip"] as string) : undefined,
      lastActiveAt: String(item["lastActiveAt"] ?? new Date().toISOString()),
      current: item["current"] === true,
    }));
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

export async function revokeSession(id: string): Promise<void> {
  await api(`/rider/sessions/${id}`, { method: "DELETE" });
}

export async function revokeAllSessions(): Promise<void> {
  await api("/rider/sessions/revoke-all", { method: "POST" });
}

/* -------------------------------- account ------------------------------- */

export async function requestAccountDeletion(reason: string) {
  return api<{ status?: string; scheduledAt?: string }>("/rider/account/delete-request", {
    method: "POST",
    reauth: true,
    idempotencyKey: newIdempotencyKey(),
    body: JSON.stringify({ reason }),
  });
}

export async function cancelAccountDeletion() {
  return api("/rider/account/delete-request/cancel", { method: "POST" });
}

/* ------------------------- notification preferences --------------------- */

export async function getNotificationPreferences(): Promise<Record<string, unknown> | null> {
  try {
    return (await api<Record<string, unknown>>("/rider/notifications/preferences")) ?? null;
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

export async function putNotificationPreferences(prefs: Record<string, unknown>): Promise<void> {
  await api("/rider/notifications/preferences", {
    method: "PUT",
    body: JSON.stringify(prefs),
  }).catch((error) => {
    if (!isMissingEndpoint(error)) throw error;
  });
}

/* ---------------------------------- push -------------------------------- */

export async function getPushPublicKey(): Promise<string | null> {
  try {
    const raw = await api<{ publicKey?: string } | string>("/push/public-key");
    return typeof raw === "string" ? raw : (raw?.publicKey ?? null);
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

export async function subscribePush(
  subscription: PushSubscriptionJSON,
  deviceId: string,
): Promise<void> {
  await api("/rider/push/subscribe", {
    method: "POST",
    body: JSON.stringify({ ...subscription, platform: "web", deviceId }),
  }).catch(() => undefined);
}

export async function unsubscribePush(): Promise<void> {
  await api("/rider/push/subscribe", { method: "DELETE" }).catch(() => undefined);
}

/* -------------------------------- support ------------------------------- */

export type SupportFaq = { id: string; question: string; answer: string; category?: string };

export async function listFaq(): Promise<SupportFaq[] | null> {
  try {
    const raw = await api<unknown>("/rider/support/faq");
    const items = Array.isArray(raw) ? raw : (raw as { items?: unknown[] })?.items;
    return Array.isArray(items) ? (items as SupportFaq[]) : null;
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

export async function createSupportTicket(input: {
  category: string;
  orderId?: string | null;
  subject: string;
  message: string;
}): Promise<Record<string, unknown> | null> {
  try {
    return await api<Record<string, unknown>>("/rider/support/tickets", {
      method: "POST",
      idempotencyKey: newIdempotencyKey(),
      body: JSON.stringify(input),
    });
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

export async function listSupportTickets(): Promise<Record<string, unknown>[] | null> {
  try {
    const raw = await api<unknown>("/rider/support/tickets");
    const items = Array.isArray(raw) ? raw : (raw as { items?: unknown[] })?.items;
    return Array.isArray(items) ? (items as Record<string, unknown>[]) : null;
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

/* --------------------------- customer fan-out ---------------------------- */

/**
 * Asks the backend to push the matching customer-facing notification for an
 * order lifecycle change (the customer app subscribes to the same events).
 * Fire-and-forget: the driver UI must never block on it.
 */
export async function notifyCustomerOrderEvent(input: {
  orderId: string;
  event: "order.offered" | "order.updated" | "order.cancelled";
  status?: string;
  reason?: string;
}): Promise<boolean> {
  try {
    await api(`/rider/orders/${input.orderId}/notify`, {
      method: "POST",
      body: JSON.stringify(input),
      idempotencyKey: `notify-${input.orderId}-${input.event}-${input.status ?? "na"}`,
    });
    return true;
  } catch (error) {
    return isMissingEndpoint(error);
  }
}

/* -------------------------- liveness audit trail ------------------------- */

export type LivenessAttemptLog = {
  sessionId: string;
  challenge: string;
  durationMs: number;
  flags: string[];
  frameHashes: string[];
  camera: Record<string, unknown>;
  device: Record<string, unknown>;
  verdict: { ok: boolean; reason: string; confidence: number };
};

/**
 * Stores the capture fingerprint (hashes + device provenance, never imagery)
 * so operations can spot re-used photos across riders. Optional endpoint.
 */
export async function logLivenessAttempt(log: LivenessAttemptLog): Promise<boolean> {
  try {
    await api("/rider/verification/liveness-log", {
      method: "POST",
      body: JSON.stringify(log),
      idempotencyKey: `liveness-${log.sessionId}`,
    });
    return true;
  } catch (error) {
    return isMissingEndpoint(error);
  }
}
