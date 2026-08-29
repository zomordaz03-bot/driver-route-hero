import { api, isMissingEndpoint, newIdempotencyKey } from "./http";
import type { RiderDocument, RiderDocumentStatus, RiderDocumentType } from "@/data/types";

/**
 * Operations/admin surface for rider verification.
 * The AHO backend owns the data; every call degrades to `null` when the
 * endpoint is not deployed yet so the screen can explain what is missing.
 */

export type RiderVerificationStatus = "unverified" | "pending" | "rejected" | "approved";

export type RiderVerificationSummary = {
  riderId: string;
  fullName: string;
  phone: string;
  city: string;
  status: RiderVerificationStatus;
  documentsApproved: number;
  documentsTotal: number;
  hasSelfie: boolean;
  submittedAt: string | null;
  updatedAt: string | null;
};

export type VerificationDecision = {
  id: string;
  at: string;
  actor: string;
  action: "submitted" | "approved" | "rejected" | "requested_changes" | "activated";
  target: RiderDocumentType | "account";
  reason?: string | undefined;
};

export type RiderVerificationDetail = {
  rider: RiderVerificationSummary;
  documents: RiderDocument[];
  selfieUrl: string | null;
  decisions: VerificationDecision[];
  liveness: {
    sessionId: string;
    at: string;
    ok: boolean;
    reason: string;
    confidence: number;
    flags: string[];
  }[];
};

function toStatus(value: unknown): RiderVerificationStatus {
  const raw = String(value ?? "").toLowerCase();
  if (raw === "approved" || raw === "active" || raw === "verified") return "approved";
  if (raw === "rejected" || raw === "blocked") return "rejected";
  if (raw === "pending" || raw === "under_review" || raw === "in_review") return "pending";
  return "unverified";
}

function toSummary(raw: Record<string, unknown>): RiderVerificationSummary {
  return {
    riderId: String(raw["riderId"] ?? raw["id"] ?? raw["_id"] ?? ""),
    fullName: String(raw["fullName"] ?? raw["name"] ?? "—"),
    phone: String(raw["phone"] ?? ""),
    city: String(raw["city"] ?? ""),
    status: toStatus(raw["verificationStatus"] ?? raw["status"]),
    documentsApproved: Number(raw["documentsApproved"] ?? 0),
    documentsTotal: Number(raw["documentsTotal"] ?? 5),
    hasSelfie: raw["hasSelfie"] === true,
    submittedAt: typeof raw["submittedAt"] === "string" ? (raw["submittedAt"] as string) : null,
    updatedAt: typeof raw["updatedAt"] === "string" ? (raw["updatedAt"] as string) : null,
  };
}

export async function listRiderVerifications(
  status?: RiderVerificationStatus,
): Promise<RiderVerificationSummary[] | null> {
  try {
    const query = status ? `?status=${status}` : "";
    const raw = await api<unknown>(`/admin/riders/verification${query}`);
    const items = Array.isArray(raw) ? raw : (raw as { items?: unknown[] })?.items;
    if (!Array.isArray(items)) return null;
    return (items as Record<string, unknown>[]).map(toSummary);
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

export async function getRiderVerification(
  riderId: string,
): Promise<RiderVerificationDetail | null> {
  try {
    const raw = await api<Record<string, unknown>>(`/admin/riders/${riderId}/verification`);
    if (!raw) return null;
    const documents = Array.isArray(raw["documents"])
      ? (raw["documents"] as Record<string, unknown>[]).map((doc) => ({
          type: doc["type"] as RiderDocumentType,
          status: (doc["status"] ?? "missing") as RiderDocumentStatus,
          url: typeof doc["url"] === "string" ? (doc["url"] as string) : undefined,
          rejectionReason:
            typeof doc["rejectionReason"] === "string"
              ? (doc["rejectionReason"] as string)
              : undefined,
          updatedAt:
            typeof doc["updatedAt"] === "string" ? (doc["updatedAt"] as string) : undefined,
        }))
      : [];
    const decisions = Array.isArray(raw["decisions"])
      ? (raw["decisions"] as Record<string, unknown>[]).map((entry, index) => ({
          id: String(entry["id"] ?? index),
          at: String(entry["at"] ?? entry["createdAt"] ?? new Date().toISOString()),
          actor: String(entry["actor"] ?? entry["by"] ?? "—"),
          action: (entry["action"] ?? "submitted") as VerificationDecision["action"],
          target: (entry["target"] ?? "account") as VerificationDecision["target"],
          reason: typeof entry["reason"] === "string" ? (entry["reason"] as string) : undefined,
        }))
      : [];
    const liveness = Array.isArray(raw["liveness"])
      ? (raw["liveness"] as Record<string, unknown>[]).map((entry) => ({
          sessionId: String(entry["sessionId"] ?? ""),
          at: String(entry["at"] ?? entry["createdAt"] ?? ""),
          ok: entry["ok"] === true,
          reason: String(entry["reason"] ?? ""),
          confidence: Number(entry["confidence"] ?? 0),
          flags: Array.isArray(entry["flags"]) ? (entry["flags"] as string[]) : [],
        }))
      : [];

    return {
      rider: toSummary((raw["rider"] as Record<string, unknown>) ?? raw),
      documents,
      selfieUrl:
        (documents.find((doc) => doc.type === "selfie")?.url ??
          (typeof raw["selfieUrl"] === "string" ? (raw["selfieUrl"] as string) : null)) ||
        null,
      decisions,
      liveness,
    };
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

/** Approves or rejects a single document. A rejection always carries a reason. */
export async function decideDocument(input: {
  riderId: string;
  type: RiderDocumentType;
  decision: "approve" | "reject";
  reason?: string | undefined;
}): Promise<void> {
  await api(`/admin/riders/${input.riderId}/documents/${input.type}/decision`, {
    method: "POST",
    idempotencyKey: newIdempotencyKey(),
    body: JSON.stringify({ decision: input.decision, reason: input.reason }),
  });
}

/** Activates or rejects the rider account as a whole. */
export async function decideRiderAccount(input: {
  riderId: string;
  decision: "approve" | "reject";
  reason?: string | undefined;
}): Promise<void> {
  await api(`/admin/riders/${input.riderId}/verification/decision`, {
    method: "POST",
    idempotencyKey: newIdempotencyKey(),
    body: JSON.stringify({ decision: input.decision, reason: input.reason }),
  });
}
