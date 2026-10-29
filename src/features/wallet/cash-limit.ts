/**
 * حد النقدية مع المندوب (Cash limit):
 * - المندوب الجديد حده 300 ج؛ بعد أسبوعين شغل الحد يتوسع لـ 2000 ج.
 * - لو النقدية اللي معاه وصلت للحد أو عدّته → «كاش بلوك»: ميستلمش طلبات
 *   الدفع عند الاستلام لحد ما يورّد، والطلبات المدفوعة أونلاين تفضل شغالة.
 */
import type { Order } from "@/data/types";

export const NEW_RIDER_CASH_LIMIT = 300;
export const EXPANDED_CASH_LIMIT = 2000;
export const EXPANSION_AFTER_DAYS = 14;

export function cashLimitFor(joinedAt: string | undefined, now = Date.now()): number {
  const joined = joinedAt ? Date.parse(joinedAt) : NaN;
  if (!Number.isFinite(joined)) return NEW_RIDER_CASH_LIMIT;
  const days = (now - joined) / (24 * 60 * 60 * 1000);
  return days >= EXPANSION_AFTER_DAYS ? EXPANDED_CASH_LIMIT : NEW_RIDER_CASH_LIMIT;
}

export function isCashBlocked(cashInHand: number, limit: number): boolean {
  return cashInHand >= limit;
}

/** المندوب المحجوب يشوف بس الطلبات المدفوعة أونلاين */
export function allowedUnderCashBlock(order: Pick<Order, "paymentMethod">, blocked: boolean): boolean {
  return !blocked || order.paymentMethod !== "cash";
}
