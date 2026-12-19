import type { PurchaseFunding, ShiftFinance } from "@/features/wallet/shift-finance";

export type DriverAvailability =
  | "offline"
  | "online"
  | "busy"
  | "on_pickup"
  | "on_delivery";

export type OrderStatus =
  | "pending"
  | "offered"
  | "accepted"
  | "rejected"
  | "arriving_pickup"
  | "arrived_pickup"
  | "picked_up"
  | "on_the_way"
  | "arrived_customer"
  | "delivered"
  | "cancelled";

export type OrderStatusEvent = {
  status: OrderStatus;
  at: string;
};

export type PaymentMethod = "cash" | "card";

export type GeoPoint = { lat: number; lng: number };

export type Driver = {
  id: string;
  fullName: string;
  phone: string;
  city: string;
  vehicle: string;
  plateNumber: string;
  avatarUrl: string | null;
  rating: number;
  /** False until the server sends a real customer rating (new drivers have none). */
  rated?: boolean | undefined;
  ratingCount?: number | undefined;
  acceptanceRate: number;
  joinedAt: string;
  availability: DriverAvailability;
  documentsVerified: boolean;
  email?: string | undefined;
  completionRate?: number | undefined;
};

export type OrderItem = {
  id: string;
  name: string;
  qty: number;
  price: number;
  imageUrl?: string | undefined;
};

export type OrderParty = {
  name: string;
  phone: string;
  address: string;
  note?: string | undefined;
  location: GeoPoint;
};

export type Order = {
  id: string;
  code: string;
  status: OrderStatus;
  createdAt: string;
  store: OrderParty;
  customer: OrderParty;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  driverPayout: number;
  paymentMethod: PaymentMethod;
  distanceKm: number;
  etaMinutes: number;
  statusHistory: OrderStatusEvent[];
  /** Per-rider offer deadline (v2); drives the accept countdown. */
  offerExpiresAt?: string | undefined;
  /** AHO Kiosk / AHO Mart delivery-only stores. */
  storeKind?: "standard" | "kiosk" | "mart" | undefined;
  purchaseFunding?: PurchaseFunding | undefined;
};

export type EarningsRange = "today" | "week" | "month";

export type EarningsSummary = {
  range: EarningsRange;
  total: number;
  deliveries: number;
  tips: number;
  bonus: number;
  base: number;
  series: { label: string; amount: number }[];
};

export type WalletTransaction = {
  id: string;
  type: "payout" | "delivery" | "bonus" | "cash_collected" | "compensation" | "cash_return" | "adjustment";
  amount: number;
  createdAt: string;
  description: string;
};

export type Wallet = {
  balance: number;
  cashInHand: number;
  /** Amount locked by withdrawal requests still awaiting payout (v2). */
  pendingWithdrawals?: number;
  transactions: WalletTransaction[];
  shiftFinance?: ShiftFinance | undefined;
};

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  type: "order" | "payout" | "system";
  deepLink?: string | undefined;
};

export type Session = {
  token: string;
  driver: Driver;
};

export type Page<T> = {
  items: T[];
  nextCursor: number | null;
};

export type WithdrawalMethod = "instapay" | "wallet" | "bank";

export type WithdrawalStatus = "pending" | "approved" | "paid" | "rejected";

export type WithdrawalRequest = {
  id: string;
  amount: number;
  method: WithdrawalMethod;
  destination: string;
  status: WithdrawalStatus;
  createdAt: string;
  note?: string | undefined;
};

export type RiderDocumentType =
  | "national_id_front"
  | "national_id_back"
  | "driving_license"
  | "vehicle_license"
  | "drug_test"
  | "criminal_record"
  | "selfie";

export type RiderDocumentStatus = "missing" | "pending" | "approved" | "rejected";

export type RiderDocument = {
  type: RiderDocumentType;
  status: RiderDocumentStatus;
  /** التسمية العربية القادمة من كتالوج السيرفر (لو موجودة) */
  labelAr?: string | undefined;
  /** upload = رفع ملف، live_camera = تصوير حي إجباري */
  captureMode?: "upload" | "live_camera" | undefined;
  required?: boolean | undefined;
  url?: string | undefined;
  rejectionReason?: string | undefined;
  expiresAt?: string | undefined;
  updatedAt?: string | undefined;
};

export type RiderSession = {
  id: string;
  device: string;
  ip?: string | undefined;
  lastActiveAt: string;
  current: boolean;
};

export type PricingConfig = {
  baseFee: number;
  perKmRate: number;
  minCompensation: number;
  cancelCompensationRate: number;
  currency: string;
};
