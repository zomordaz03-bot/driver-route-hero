import type { DriverAvailability, Order, OrderStatus } from "@/data/types";

/**
 * Single source of truth for the delivery lifecycle.
 * Every state change in the app must go through these rules so the UI,
 * the data layer and the order history stay consistent.
 */

/** Ordered happy path once an order is assigned to the driver. */
export const DELIVERY_FLOW: OrderStatus[] = [
  "accepted",
  "arriving_pickup",
  "arrived_pickup",
  "picked_up",
  "on_the_way",
  "arrived_customer",
  "delivered",
];

/** Statuses that mean the driver currently owns an order. */
export const ASSIGNED_STATUSES: OrderStatus[] = DELIVERY_FLOW.slice(0, -1);

export const TERMINAL_STATUSES: OrderStatus[] = ["delivered", "cancelled", "rejected"];

/** Allowed transitions — anything not listed here is an invalid state change. */
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["offered", "accepted", "cancelled"],
  offered: ["accepted", "rejected", "cancelled"],
  rejected: [],
  cancelled: [],
  // Happy-path successors come from DELIVERY_FLOW so a new step is never skipped or rejected.
  ...(Object.fromEntries(
    DELIVERY_FLOW.map((status, i) => {
      const next = DELIVERY_FLOW[i + 1];
      return [status, next ? [next, "cancelled"] : []];
    }),
  ) as Record<(typeof DELIVERY_FLOW)[number], OrderStatus[]>),
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function nextStatus(current: OrderStatus): OrderStatus | null {
  const index = DELIVERY_FLOW.indexOf(current);
  if (index === -1 || index === DELIVERY_FLOW.length - 1) return null;
  return DELIVERY_FLOW[index + 1] ?? null;
}

export function isAssigned(order: Pick<Order, "status">): boolean {
  return ASSIGNED_STATUSES.includes(order.status);
}

export function isTerminal(status: OrderStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

/** True while the driver is still heading to (or waiting at) the store. */
export function isPickupPhase(status: OrderStatus): boolean {
  return status === "accepted" || status === "arriving_pickup" || status === "arrived_pickup";
}

/** Driver availability implied by the order the driver is currently on. */
export function availabilityForStatus(status: OrderStatus | null): DriverAvailability {
  if (!status || isTerminal(status)) return "online";
  if (isPickupPhase(status)) return "on_pickup";
  if (ASSIGNED_STATUSES.includes(status)) return "on_delivery";
  return "online";
}

export type StepAction = {
  next: OrderStatus;
  /** i18n key of the button label */
  labelKey: string;
  /** i18n key of the confirmation dialog title */
  confirmTitleKey: string;
  /** i18n key of the confirmation dialog body */
  confirmBodyKey: string;
  /** action requires the driver to be reasonably close to the target */
  requiresProximity: boolean;
};

/** The one action the driver can take from the current status. */
export function stepAction(status: OrderStatus): StepAction | null {
  switch (status) {
    case "accepted":
      return {
        next: "arriving_pickup",
        labelKey: "flow.startPickup",
        confirmTitleKey: "flow.startPickupTitle",
        confirmBodyKey: "flow.startPickupBody",
        requiresProximity: false,
      };
    case "arriving_pickup":
      return {
        next: "arrived_pickup",
        labelKey: "flow.arrivedPickup",
        confirmTitleKey: "flow.arrivedPickupTitle",
        confirmBodyKey: "flow.arrivedPickupBody",
        requiresProximity: true,
      };
    case "arrived_pickup":
      return {
        next: "picked_up",
        labelKey: "flow.confirmPickup",
        confirmTitleKey: "flow.confirmPickupTitle",
        confirmBodyKey: "flow.confirmPickupBody",
        requiresProximity: true,
      };
    case "picked_up":
      return {
        next: "on_the_way",
        labelKey: "flow.startDelivery",
        confirmTitleKey: "flow.startDeliveryTitle",
        confirmBodyKey: "flow.startDeliveryBody",
        requiresProximity: false,
      };
    case "on_the_way":
      return {
        next: "arrived_customer",
        labelKey: "flow.arrivedCustomer",
        confirmTitleKey: "flow.arrivedCustomerTitle",
        confirmBodyKey: "flow.arrivedCustomerBody",
        requiresProximity: true,
      };
    case "arrived_customer":
      return {
        next: "delivered",
        labelKey: "flow.confirmDelivery",
        confirmTitleKey: "flow.confirmDeliveryTitle",
        confirmBodyKey: "flow.confirmDeliveryBody",
        requiresProximity: true,
      };
    default:
      return null;
  }
}

export function appendStatusEvent(order: Order, status: OrderStatus): Order {
  return {
    ...order,
    status,
    statusHistory: [...(order.statusHistory ?? []), { status, at: new Date().toISOString() }],
  };
}
