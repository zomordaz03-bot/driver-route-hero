import { api } from "@/data/api/http";
import { localStore } from "@/lib/storage";
import { AppError } from "@/data/api/client";

const KEY = "driver.pendingCashConfirmation";

export function pendingCashConfirmation(orderId: string): boolean {
  return (localStore.get<string[]>(KEY) ?? []).includes(orderId);
}

export async function confirmCashCollection(orderId: string): Promise<void> {
  const pending = localStore.get<string[]>(KEY) ?? [];
  localStore.set(KEY, Array.from(new Set([...pending, orderId])));
  try {
    await api(`/rider/orders/${orderId}/cash-collected`, {
      method: "POST", idempotencyKey: `cash-${orderId}`,
    });
  } catch {
    throw new AppError("التسليم اتسجل، لكن تأكيد تحصيل الكاش لم يكتمل؛ أعد المحاولة أو تواصل مع الدعم", "validation");
  }
  localStore.set(KEY, (localStore.get<string[]>(KEY) ?? []).filter((id) => id !== orderId));
}

/** Delivered orders whose cash confirmation has not reached the server yet. */
export function pendingCashOrders(): string[] {
  return localStore.get<string[]>(KEY) ?? [];
}

/** Retries each pending confirmation with its stable key; returns the ones that went through. */
export async function flushPendingCash(): Promise<string[]> {
  const confirmed: string[] = [];
  for (const orderId of pendingCashOrders()) {
    try {
      await confirmCashCollection(orderId);
      confirmed.push(orderId);
    } catch {
      /* stays pending and visible for the next attempt */
    }
  }
  return confirmed;
}
