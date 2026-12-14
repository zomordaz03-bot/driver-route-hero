import type { Order } from "@/data/types";

/**
 * AHO-owned delivery-only stores (owner decision, 14 Dec 2026).
 * AHO Kiosk and AHO Mart are two separate stores in each zone, and both send
 * the rider to the same fixed hypermarket location (the store's location on
 * the server), where the rider buys the order. AHO keeps no warehouse or stock.
 */
export type StoreKind = "standard" | "kiosk" | "mart";

const KIOSK_NAMES = ["aho كشك", "أهو كشك", "اهو كشك", "أهوه كشك", "اهوه كشك", "aho kiosk"];
const MART_NAMES = ["aho mart", "aho مارت", "أهو مارت", "اهو مارت", "أهوه مارت", "اهوه مارت"];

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

/** Every store, Kiosk and Mart included, has a fixed pickup point on the server. */
export function hasFixedPickup(_order: Pick<Order, "storeKind">): boolean {
  return true;
}
