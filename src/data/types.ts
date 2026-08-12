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
  acceptanceRate: number;
  joinedAt: string;
  availability: DriverAvailability;
  documentsVerified: boolean;
};

export type OrderItem = {
  id: string;
  name: string;
  qty: number;
  price: number;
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
  type: "payout" | "delivery" | "bonus" | "cash_collected" | "compensation" | "cash_return";
  amount: number;
  createdAt: string;
  description: string;
};

export type Wallet = {
  balance: number;
  cashInHand: number;
  transactions: WalletTransaction[];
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
