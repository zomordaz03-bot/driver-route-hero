import type { Order, OrderItem } from "@/data/types";

export const NO_LIQUIDITY_REASON = "insufficient_purchase_funds";

/** Never confuse the customer's total/delivery fee with a purchase advance. */
export function requiredPurchaseCash(order: Pick<Order, "storeKind" | "purchaseFunding">): number | null {
  return order.storeKind === "kiosk" || order.storeKind === "mart" ? order.purchaseFunding?.requiredAmount ?? null : null;
}

export function pickingComplete(items: OrderItem[], picked: ReadonlySet<string>): boolean {
  return items.length > 0 && items.every((item) => picked.has(item.id));
}