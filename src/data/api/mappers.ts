import { mapPurchaseFunding } from "@/features/wallet/shift-finance";
import { resolveStoreKind } from "@/features/orders/store-kind";
import type {
  Driver,
  DriverAvailability,
  GeoPoint,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
} from "../types";

/** Raw shapes coming from the AHO backend (loosely typed on purpose). */
export type RawUser = {
  id?: string;
  _id?: string;
  phone?: string;
  name?: string | null;
  role?: string;
  city?: string;
  vehicle?: string | { type?: string; model?: string; plateNumber?: string };
  plateNumber?: string;
  email?: string;
  completionRate?: number;
  documentsVerified?: boolean;
  avatarUrl?: string | null;
  avatar?: string | null;
  rating?: number;
  ratingCount?: number;
  ratingsCount?: number;
  reviewsCount?: number;
  acceptanceRate?: number;
  createdAt?: string;
  isVerified?: boolean;
};

export type RawOrder = Record<string, unknown>;

const num = (value: unknown, fallback = 0): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

/**
 * Orders paid before delivery (card, AHO Pay wallet, other online methods) must
 * never be shown as cash: the rider would ask a customer who already paid for
 * money and record a cash collection. "card" is labelled "paid online" in the UI.
 */
const PREPAID_METHODS = new Set(["card", "wallet", "aho_pay", "ahopay", "online", "easykash"]);
export function mapPaymentMethod(value: unknown): PaymentMethod {
  const method = typeof value === "string" ? value.trim().toLowerCase() : "";
  return PREPAID_METHODS.has(method) ? "card" : "cash";
}

const str = (value: unknown, fallback = ""): string =>
  typeof value === "string" && value.length > 0 ? value : fallback;

/** Backend stores money in piasters. */
export const fromPiasters = (value: unknown): number => Math.round(num(value)) / 100;

const STATUS_MAP: Record<string, OrderStatus> = {
  pending: "pending",
  accepted: "accepted",
  preparing: "accepted",
  ready: "accepted",
  assigned: "accepted",
  picked_up: "picked_up",
  arriving_pickup: "arriving_pickup",
  arriving_at_pickup: "arriving_pickup",
  arrived_pickup: "arrived_pickup",
  arrived_at_pickup: "arrived_pickup",
  on_the_way: "on_the_way",
  delivering: "on_the_way",
  arrived_customer: "arrived_customer",
  arrived_at_customer: "arrived_customer",
  offered: "offered",
  rejected: "rejected",
  delivered: "delivered",
  cancelled: "cancelled",
  canceled: "cancelled",
};

/** Shared alias normalizer: unknown values return null (callers pick their own default). */
export function normalizeStatusAlias(value: unknown): OrderStatus | null {
  return typeof value === "string" ? (STATUS_MAP[value] ?? null) : null;
}

export function mapStatus(value: unknown): OrderStatus {
  return normalizeStatusAlias(value) ?? "pending";
}

/**
 * v2 keeps the store lifecycle in `status` and the rider delivery lifecycle in
 * `riderStatus`. The rider app always prefers `riderStatus` when present.
 */
export function mapRiderStatus(raw: RawOrder): OrderStatus {
  const rider = raw["riderStatus"];
  if (typeof rider === "string" && rider.length > 0) return mapStatus(rider);
  return mapStatus(raw["status"]);
}

/**
 * App status -> the status value the backend expects next.
 * handover v4 (2026-09-03): the rider lifecycle uses the explicit public names
 * arriving_at_pickup / arrived_at_pickup / arrived_at_customer, with the legacy
 * aliases still accepted server-side.
 */
export const BACKEND_STATUS: Record<OrderStatus, string> = {
  pending: "pending",
  offered: "pending",
  accepted: "accepted",
  rejected: "pending",
  arriving_pickup: "arriving_at_pickup",
  arrived_pickup: "arrived_at_pickup",
  picked_up: "picked_up",
  on_the_way: "on_the_way",
  arrived_customer: "arrived_at_customer",
  delivered: "delivered",
  cancelled: "cancelled",
};

function geo(source: unknown): GeoPoint {
  const record = (source ?? {}) as Record<string, unknown>;
  const coords = record["coordinates"];
  if (Array.isArray(coords) && coords.length >= 2) {
    return { lng: num(coords[0]), lat: num(coords[1]) };
  }
  return { lat: num(record["lat"], 30.0444), lng: num(record["lng"], 31.2357) };
}

function addressText(source: unknown): string {
  if (typeof source === "string") return source;
  const record = (source ?? {}) as Record<string, unknown>;
  return [record["line1"], record["line2"], record["label"]]
    .filter((part): part is string => typeof part === "string" && part.length > 0)
    .join(" - ");
}

export function mapOrder(raw: RawOrder): Order {
  const store = (raw["storeId"] ?? raw["store"] ?? {}) as Record<string, unknown>;
  const customer = (raw["customerId"] ?? raw["customer"] ?? raw["user"] ?? {}) as Record<
    string,
    unknown
  >;
  const address = raw["address"] ?? customer["address"];
  const rawItems = Array.isArray(raw["items"]) ? (raw["items"] as Record<string, unknown>[]) : [];

  const items: OrderItem[] = rawItems.map((item, index) => ({
    id: str(item["_id"], `item-${index}`),
    name: str(item["name"], "منتج"),
    qty: num(item["quantity"], 1),
    price: fromPiasters(item["price"]),
    imageUrl: typeof item["imageUrl"] === "string" && /^https:\/\//.test(item["imageUrl"]) ? item["imageUrl"] : undefined,
  }));

  const deliveryFee = fromPiasters(raw["deliveryFee"]);
  const subtotal = fromPiasters(raw["subtotal"]);
  const total = fromPiasters(raw["total"]) || subtotal + deliveryFee;
  const id = str(raw["_id"], str(raw["id"]));

  const status = mapRiderStatus(raw);
  const rawHistory = Array.isArray(raw["statusHistory"])
    ? (raw["statusHistory"] as Record<string, unknown>[])
    : [];
  const statusHistory = rawHistory
    .map((entry) => ({
      status: mapStatus(entry["status"]),
      at: str(entry["at"], str(entry["createdAt"], "")),
    }))
    .filter((entry) => entry.at.length > 0);
  const offerExpiresAt = typeof raw["offerExpiresAt"] === "string"
    ? (raw["offerExpiresAt"] as string)
    : undefined;

  return {
    id,
    code: str(raw["code"], `#${id.slice(-6).toUpperCase()}`),
    status,
    createdAt: str(raw["createdAt"], new Date().toISOString()),
    store: {
      name: str(store["name"], "متجر أهو"),
      phone: str(store["phone"]),
      address: addressText(store["address"]) || str(store["zoneName"]),
      location: geo(store["location"]),
    },
    storeKind: resolveStoreKind(store),
    purchaseFunding: mapPurchaseFunding(raw["purchaseFunding"]),
    customer: {
      name: str(customer["name"], str(raw["customerName"], "عميل")),
      phone: str(customer["phone"], str(raw["customerPhone"])),
      address: addressText(address),
      note: typeof raw["notes"] === "string" ? (raw["notes"] as string) : undefined,
      location: geo(
        (address as Record<string, unknown> | undefined)?.["location"] ?? customer["location"],
      ),
    },
    items,
    subtotal,
    deliveryFee,
    total,
    driverPayout: fromPiasters(raw["riderPayout"]) || deliveryFee,
    paymentMethod: mapPaymentMethod(raw["paymentMethod"]),
    distanceKm: num(raw["distanceKm"], 0),
    etaMinutes: num(raw["etaMinutes"], 30),
    statusHistory:
      statusHistory.length > 0
        ? statusHistory
        : [{ status, at: str(raw["updatedAt"], new Date().toISOString()) }],
    offerExpiresAt,
  };
}

export function mapDriver(user: RawUser, availability: DriverAvailability): Driver {
  const vehicle = typeof user.vehicle === "object" && user.vehicle !== null ? user.vehicle : null;
  const vehicleLabel = vehicle
    ? [vehicle.type, vehicle.model].filter(Boolean).join(" · ")
    : str(user.vehicle);
  return {
    id: str(user.id, str(user._id)),
    fullName: user.name ?? "مندوب أهو",
    phone: str(user.phone),
    city: str(user.city, "—"),
    vehicle: str(vehicleLabel, "—"),
    plateNumber: str(vehicle?.plateNumber, str(user.plateNumber, "—")),
    avatarUrl: user.avatarUrl ?? user.avatar ?? null,
    email: user.email,
    // Service sends rates as percentages (0–100); the app works with 0–1.
    completionRate: typeof user.completionRate === "number" ? toRatio(user.completionRate) : undefined,
    rating: num(user.rating, 5),
    ...ratingFields(user),
    acceptanceRate: toRatio(num(user.acceptanceRate, 100)),
    joinedAt: str(user.createdAt, new Date().toISOString()),
    availability: user.documentsVerified === true ? availability : "offline",
    documentsVerified: user.documentsVerified === true,
  };
}

/** A rating counts only when the server sent one in the 1–5 range, with its review count when known. */
function ratingFields(user: RawUser): { rated: boolean; ratingCount?: number } {
  const rated = typeof user.rating === "number" && user.rating >= 1 && user.rating <= 5;
  const count = [user.ratingCount, user.ratingsCount, user.reviewsCount].find((v) => typeof v === "number" && v >= 0);
  // A server that reports zero reviews has not rated the driver yet, whatever default it sends.
  if (count === 0) return { rated: false, ratingCount: 0 };
  return { rated, ...(typeof count === "number" ? { ratingCount: Math.round(count) } : {}) };
}

/** Accepts either a 0–1 ratio or a 0–100 percentage and returns a 0–1 ratio. */
export function toRatio(value: number): number {
  const ratio = value > 1 ? value / 100 : value;
  return Math.min(1, Math.max(0, ratio));
}
