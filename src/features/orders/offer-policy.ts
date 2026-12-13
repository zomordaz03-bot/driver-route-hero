import type { DriverAvailability, Order } from "@/data/types";

export function canReceiveOffers(availability: DriverAvailability | undefined, hasActive: boolean, documentsVerified?: boolean) {
  return documentsVerified === true && availability === "online" && !hasActive;
}

export function offerSecondsRemaining(expiresAt: string | undefined, now = Date.now()): number | null {
  if (!expiresAt) return null;
  const deadline = Date.parse(expiresAt);
  return Number.isFinite(deadline) ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
}

export function isOpenOffer(order: Pick<Order, "status" | "offerExpiresAt">, now = Date.now()) {
  return (order.status === "pending" || order.status === "offered") &&
    offerSecondsRemaining(order.offerExpiresAt, now) !== 0;
}
/** The one rule for offers a driver can actually accept: open, inside coverage, allowed by the cash block. */
export function isActionableOffer(
  order: Order,
  opts: { deliverable: (order: Order) => boolean; cashAllowed: (order: Order) => boolean; now?: number },
) {
  return isOpenOffer(order, opts.now) && opts.deliverable(order) && opts.cashAllowed(order);
}
