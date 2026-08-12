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
  vehicle?: string;
  plateNumber?: string;
  avatar?: string | null;
  rating?: number;
  acceptanceRate?: number;
  createdAt?: string;
  isVerified?: boolean;
};

export type RawOrder = Record<string, unknown>;

const num = (value: unknown, fallback = 0): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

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
  arrived_pickup: "arrived_pickup",
  on_the_way: "on_the_way",
  delivering: "on_the_way",
  arrived_customer: "arrived_customer",
  offered: "offered",
  rejected: "rejected",
  delivered: "delivered",
  cancelled: "cancelled",
  canceled: "cancelled",
};

export function mapStatus(value: unknown): OrderStatus {
  return STATUS_MAP[str(value, "pending")] ?? "pending";
}

/** App status -> the status value the backend expects next. */
export const BACKEND_STATUS: Record<OrderStatus, string> = {
  pending: "pending",
  offered: "pending",
  accepted: "accepted",
  rejected: "pending",
  arriving_pickup: "accepted",
  arrived_pickup: "accepted",
  picked_up: "picked_up",
  on_the_way: "picked_up",
  arrived_customer: "picked_up",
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
  }));

  const deliveryFee = fromPiasters(raw["deliveryFee"]);
  const subtotal = fromPiasters(raw["subtotal"]);
  const total = fromPiasters(raw["total"]) || subtotal + deliveryFee;
  const id = str(raw["_id"], str(raw["id"]));

  return {
    id,
    code: str(raw["code"], `#${id.slice(-6).toUpperCase()}`),
    status: mapStatus(raw["status"]),
    createdAt: str(raw["createdAt"], new Date().toISOString()),
    store: {
      name: str(store["name"], "متجر أهو"),
      phone: str(store["phone"]),
      address: addressText(store["address"]) || str(store["zoneName"]),
      location: geo(store["location"]),
    },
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
    paymentMethod: (str(raw["paymentMethod"], "cash") === "card"
      ? "card"
      : "cash") as PaymentMethod,
    distanceKm: num(raw["distanceKm"], 0),
    etaMinutes: num(raw["etaMinutes"], 30),
    statusHistory: [
      { status: mapStatus(raw["status"]), at: str(raw["updatedAt"], new Date().toISOString()) },
    ],
  };
}

export function mapDriver(user: RawUser, availability: DriverAvailability): Driver {
  return {
    id: str(user.id, str(user._id)),
    fullName: user.name ?? "مندوب أهو",
    phone: str(user.phone),
    city: str(user.city, "—"),
    vehicle: str(user.vehicle, "—"),
    plateNumber: str(user.plateNumber, "—"),
    avatarUrl: user.avatar ?? null,
    rating: num(user.rating, 5),
    acceptanceRate: num(user.acceptanceRate, 100),
    joinedAt: str(user.createdAt, new Date().toISOString()),
    availability,
    documentsVerified: user.isVerified !== false,
  };
}
