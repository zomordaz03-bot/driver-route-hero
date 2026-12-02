import type { Order } from "@/data/types";

/**
 * AHO-owned delivery-only stores.
 * - kiosk: no fixed branch; the rider buys from any kiosk on the way to the customer.
 * - mart:  AHO micro-warehouse with a fixed location; the rider picks up there.
 */
export type StoreKind = "standard" | "kiosk" | "mart";

const KIOSK_NAMES = ["aho كشك", "أهو كشك", "اهو كشك", "aho kiosk"];
const MART_NAMES = ["aho mart", "aho مارت", "أهو مارت", "اهو مارت"];

function norm(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g, " ") : "";
}

/** Server `store.type` (kiosk | mart) wins; the exact store name is a fallback. */
export function resolveStoreKind(store: Record<string, unknown>): StoreKind {
  const type = norm(store["type"] ?? store["storeType"] ?? store["kind"]);
  if (type === "kiosk" || type === "aho_kiosk") return "kiosk";
  if (type === "mart" || type === "aho_mart" || type === "dark_store") return "mart";
  const name = norm(store["name"]);
  if (KIOSK_NAMES.includes(name)) return "kiosk";
  if (MART_NAMES.includes(name)) return "mart";
  return "standard";
}

export function storeKindOf(order: Pick<Order, "storeKind">): StoreKind {
  return order.storeKind ?? "standard";
}

/** Kiosk orders have no fixed pickup point, so no store navigation or proximity check. */
export function hasFixedPickup(order: Pick<Order, "storeKind">): boolean {
  return storeKindOf(order) !== "kiosk";
}
