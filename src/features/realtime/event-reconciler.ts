import { normalizeStatusAlias } from "@/data/api/mappers";
import { DELIVERY_FLOW } from "@/features/orders/order-flow";
import type { OrderStatus } from "@/data/types";
import type { RealtimeEvent } from "./order-stream";

/**
 * Conflict guard for realtime order events.
 *
 * The driver app and the customer app both mutate the same order, so the SSE
 * stream can deliver the *same* event twice (reconnect replay) or deliver two
 * events out of order (network jitter, two producers). Applying those blindly
 * makes the UI flip backwards — e.g. `on_the_way` → `picked_up`.
 *
 * Rules, in order:
 *  1. Drop an event whose delivery id was already seen (idempotency).
 *  2. Drop an event whose (version | sequence) is not greater than the last
 *     one accepted for that order.
 *  3. With no version, fall back to the event timestamp.
 *  4. With neither, fall back to lifecycle rank: a status may never move
 *     backwards, and terminal states (delivered/cancelled/rejected) are final.
 */

export type NormalizedOrderEvent = {
  name: "order.offered" | "order.updated" | "order.cancelled";
  orderId: string;
  orderCode?: string;
  status?: OrderStatus;
  version?: number;
  at: number;
  payload: Record<string, unknown>;
};

/** Monotonic lifecycle rank — higher never rolls back to lower. */
const RANK: Record<OrderStatus, number> = {
  pending: 0,
  offered: 1,
  // In-progress ranks follow the shared delivery sequence.
  ...(Object.fromEntries(DELIVERY_FLOW.map((status, i) => [status, i + 2])) as Record<(typeof DELIVERY_FLOW)[number], number>),
  delivered: DELIVERY_FLOW.length + 1,
  cancelled: DELIVERY_FLOW.length + 1,
  rejected: DELIVERY_FLOW.length + 1,
};
const TERMINAL_RANK = DELIVERY_FLOW.length + 1;

const TERMINAL: OrderStatus[] = ["delivered", "cancelled", "rejected"];

type OrderState = { version: number; at: number; rank: number; terminal: boolean };

const seenIds = new Set<string>();
const seenOrder: string[] = [];
const orders = new Map<string, OrderState>();
const localEchoes = new Set<string>();
const MAX_SEEN = 500;

function rememberId(id: string) {
  seenIds.add(id);
  seenOrder.push(id);
  while (seenOrder.length > MAX_SEEN) {
    const oldest = seenOrder.shift();
    if (oldest) seenIds.delete(oldest);
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function pickString(source: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value) return value;
  }
  return undefined;
}

function pickNumber(source: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return undefined;
}

/** Maps the wire event name (customer app or legacy bridge) to our three names. */
export function resolveEventName(event: RealtimeEvent): string {
  if (event.type && event.type !== "message") return event.type;
  const payload = asRecord(event.payload);
  const inner = payload["type"] ?? payload["event"];
  return typeof inner === "string" ? inner : event.type;
}

function canonicalName(raw: string, status?: OrderStatus): NormalizedOrderEvent["name"] | null {
  const name = raw.replace(/_/g, ".");
  if (name === "order.offered" || name === "order.offer") return "order.offered";
  if (name === "order.cancelled" || name === "order.canceled") return "order.cancelled";
  if (name === "order.updated" || name === "order.status" || name === "orders") {
    if (status === "cancelled" || status === "rejected") return "order.cancelled";
    if (status === "offered") return "order.offered";
    return "order.updated";
  }
  if (name.startsWith("order.")) return "order.updated";
  return null;
}

/**
 * Returns the normalized event when it should be applied, or `null` when it is
 * a duplicate / stale / backwards frame that must be ignored.
 */
export function reconcileEvent(event: RealtimeEvent): NormalizedOrderEvent | null {
  const payload = asRecord(event.payload);
  const body = asRecord(payload["order"] ?? payload["data"] ?? payload);

  const orderId =
    pickString(body, ["orderId", "order_id", "id"]) ??
    pickString(payload, ["orderId", "order_id", "id"]);
  if (!orderId) return null;

  const rawStatus =
    pickString(body, ["riderStatus", "rider_status", "status"]) ??
    pickString(payload, ["riderStatus", "rider_status", "status"]);
  const status = normalizeStatusAlias(rawStatus) ?? undefined;

  const name = canonicalName(resolveEventName(event), status);
  if (!name) return null;

  const deliveryId =
    pickString(payload, ["eventId", "event_id", "id"]) ??
    (status ? `${orderId}:${status}` : undefined);

  const version = pickNumber(body, ["version", "seq", "sequence", "revision"]) ??
    pickNumber(payload, ["version", "seq", "sequence", "revision"]);

  const atRaw =
    pickString(body, ["updatedAt", "updated_at", "at", "timestamp"]) ??
    pickString(payload, ["updatedAt", "updated_at", "at", "timestamp"]);
  const parsed = atRaw ? Date.parse(atRaw) : Number.NaN;
  const at = Number.isFinite(parsed) ? parsed : Date.now();

  const key = deliveryId ? `${orderId}#${deliveryId}#${version ?? at}` : undefined;
  if (key && seenIds.has(key)) return null;

  // Echo of a change this device just performed: apply it silently.
  if (status && localEchoes.has(`${orderId}:${status}`)) {
    localEchoes.delete(`${orderId}:${status}`);
    return null;
  }

  const previous = orders.get(orderId);
  const rank = status ? RANK[status] : -1;

  if (previous) {
    if (previous.terminal && name !== "order.cancelled") return null;
    if (previous.terminal && status && RANK[status] >= TERMINAL_RANK && previous.rank >= TERMINAL_RANK) return null;
    if (version !== undefined && previous.version >= 0) {
      if (version <= previous.version) return null;
    } else if (status && rank >= 0 && rank < previous.rank) {
      return null; // backwards status with no version to justify it
    } else if (version === undefined && rank === previous.rank && at <= previous.at) {
      return null; // replay of the same state
    }
  }

  orders.set(orderId, {
    version: version ?? previous?.version ?? -1,
    at,
    rank: Math.max(rank, previous?.rank ?? -1),
    terminal: status ? TERMINAL.includes(status) : (previous?.terminal ?? false),
  });
  if (key) rememberId(key);

  const orderCode = pickString(body, ["code", "orderCode", "reference"]);

  return {
    name,
    orderId,
    ...(orderCode ? { orderCode } : {}),
    ...(status ? { status } : {}),
    ...(version !== undefined ? { version } : {}),
    at,
    payload: body,
  };
}

/** Test/logout helper — clears the dedupe memory. */
export function resetReconciler() {
  seenIds.clear();
  seenOrder.length = 0;
  orders.clear();
  localEchoes.clear();
}

/**
 * Records a change the driver just made locally, so the echo frame that comes
 * back over the stream is treated as a duplicate instead of re-notifying.
 */
export function markLocalChange(orderId: string, status: OrderStatus) {
  const previous = orders.get(orderId);
  const rank = RANK[status] ?? -1;
  orders.set(orderId, {
    version: previous?.version ?? -1,
    at: Date.now(),
    rank: Math.max(rank, previous?.rank ?? -1),
    terminal: TERMINAL.includes(status),
  });
  localEchoes.add(`${orderId}:${status}`);
}
