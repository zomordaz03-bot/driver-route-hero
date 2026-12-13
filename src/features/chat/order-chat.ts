import { api, isMissingEndpoint, newIdempotencyKey } from "@/data/api/http";
import { AppError } from "@/data/api/client";

export type ChatMessage = { id: string; from: "rider" | "customer" | "system"; text: string; at: string };

export const QUICK_REPLIES = [
  "أنا في الطريق للمتجر",
  "استلمت طلبك وفي الطريق إليك",
  "وصلت، أنا قدام العنوان",
  "ممكن تأكد العنوان بالظبط؟",
  "في صنف مش متوفر، هتصل بيك",
] as const;

export const MAX_CHAT_LENGTH = 500;

/** Trims and bounds a message; null means nothing valid to send. */
export function cleanChatText(raw: string): string | null {
  const text = raw.replace(/\s+/g, " ").trim();
  return text.length === 0 || text.length > MAX_CHAT_LENGTH ? null : text;
}

function mapMessage(raw: Record<string, unknown>): ChatMessage {
  const role = String(raw["senderRole"] ?? raw["from"] ?? "");
  return {
    id: String(raw["id"] ?? raw["_id"] ?? ""),
    from: role === "rider" || role === "customer" ? role : "system",
    text: String(raw["text"] ?? raw["body"] ?? ""),
    at: String(raw["createdAt"] ?? raw["at"] ?? ""),
  };
}

export const CHAT_UNAVAILABLE = "المحادثة مع العميل بتتفعّل على السيرفر حاليًا؛ استخدم الاتصال مؤقتًا";

export async function listChat(orderId: string): Promise<ChatMessage[]> {
  try {
    const raw = await api<unknown>(`/rider/orders/${orderId}/messages`);
    const items = Array.isArray(raw) ? raw : ((raw as { items?: unknown[] } | null)?.items ?? []);
    return (items as Record<string, unknown>[]).map(mapMessage).sort((a, b) => a.at.localeCompare(b.at));
  } catch (error) {
    if (isMissingEndpoint(error)) throw new AppError(CHAT_UNAVAILABLE, "validation");
    throw error;
  }
}

export async function sendChat(orderId: string, raw: string): Promise<void> {
  const text = cleanChatText(raw);
  if (!text) throw new AppError("اكتب رسالة (حتى 500 حرف)", "validation");
  try {
    await api(`/rider/orders/${orderId}/messages`, {
      method: "POST", idempotencyKey: newIdempotencyKey(), body: JSON.stringify({ text }),
    });
  } catch (error) {
    if (isMissingEndpoint(error)) throw new AppError(CHAT_UNAVAILABLE, "validation");
    throw error;
  }
}
