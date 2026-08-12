import { AppError } from "./client";
import { api, clearTokens, setTokens } from "./http";
import type { AuthTokens } from "./http";
import { BACKEND_STATUS, NEXT_STATUS, mapDriver, mapOrder } from "./mappers";
import type { RawOrder, RawUser } from "./mappers";
import type { DataSource } from "../repositories/contracts";
import type {
  AppNotification,
  Driver,
  DriverAvailability,
  EarningsRange,
  EarningsSummary,
  Order,
  Page,
  Session,
  Wallet,
  WalletTransaction,
} from "../types";
import { listWithdrawals, saveWithdrawal } from "@/data/withdrawals-store";
import { localStore, secureStorage } from "@/lib/storage";

const PAGE_SIZE = 8;
const AVAILABILITY_KEY = "driver.availability";

function getAvailability(): DriverAvailability {
  return localStore.get<DriverAvailability>(AVAILABILITY_KEY) ?? "offline";
}

function paginate<T>(items: T[], cursor = 0): Page<T> {
  const slice = items.slice(cursor, cursor + PAGE_SIZE);
  const next = cursor + PAGE_SIZE;
  return { items: slice, nextCursor: next < items.length ? next : null };
}

async function currentUser(): Promise<RawUser> {
  const user = await api<RawUser>("/auth/me");
  if (!user) throw new AppError("انتهت الجلسة، سجّل الدخول مرة أخرى", "auth");
  return user;
}

async function fetchOrders(query = ""): Promise<Order[]> {
  const raw = await api<RawOrder[] | { orders?: RawOrder[] }>(`/rider/orders${query}`);
  const list = Array.isArray(raw) ? raw : (raw?.orders ?? []);
  return list.map(mapOrder);
}

const isAssigned = (order: Order) =>
  order.status === "accepted" || order.status === "picked_up" || order.status === "delivering";

async function patchStatus(id: string, status: string): Promise<Order> {
  const raw = await api<RawOrder>(`/rider/orders/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return mapOrder(raw ?? {});
}

function sumPayouts(orders: Order[]) {
  return orders.reduce((total, order) => total + order.driverPayout, 0);
}

function withinRange(iso: string, range: EarningsRange) {
  const date = new Date(iso).getTime();
  const now = Date.now();
  const days = range === "today" ? 1 : range === "week" ? 7 : 30;
  return now - date <= days * 24 * 60 * 60 * 1000;
}

export const ahoDataSource: DataSource = {
  auth: {
    async login({ phone }) {
      // The AHO backend authenticates with a phone OTP, no password.
      await api("/auth/request-otp", { method: "POST", body: JSON.stringify({ phone }) });
      throw new AppError("otp_required", "validation");
    },
    async register({ phone }) {
      await api("/auth/request-otp", { method: "POST", body: JSON.stringify({ phone }) });
      return { otpRequired: true, phone };
    },
    async requestOtp({ phone }) {
      await api("/auth/request-otp", { method: "POST", body: JSON.stringify({ phone }) });
      return { otpRequired: true, phone };
    },
    async verifyOtp({ phone, code }): Promise<Session> {
      const tokens = await api<AuthTokens & { user?: RawUser }>("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ phone, code }),
      });
      // The backend may return bearer tokens, or set httpOnly session cookies only.
      setTokens(tokens);
      const user = tokens.user ?? (await currentUser());
      if (user.role && user.role !== "rider") {
        clearTokens();
        throw new AppError("هذا الحساب ليس حساب مندوب", "auth");
      }
      const token = tokens.accessToken ?? "cookie-session";
      secureStorage.setToken(token);
      return {
        token,
        driver: mapDriver(user, getAvailability()),
      };
    },
    async requestPasswordReset({ phone }) {
      await api("/auth/request-otp", { method: "POST", body: JSON.stringify({ phone }) });
      return { sent: true };
    },
    async logout() {
      await api("/auth/logout", { method: "POST" }).catch(() => undefined);
      clearTokens();
    },
  },

  driver: {
    async getProfile(): Promise<Driver> {
      return mapDriver(await currentUser(), getAvailability());
    },
    async setAvailability(status: DriverAvailability): Promise<Driver> {
      localStore.set(AVAILABILITY_KEY, status);
      return mapDriver(await currentUser(), status);
    },
  },

  orders: {
    async listAvailable(cursor = 0) {
      if (getAvailability() === "offline") return { items: [], nextCursor: null };
      const orders = await fetchOrders();
      return paginate(
        orders.filter((order) => order.status === "pending"),
        cursor,
      );
    },
    async getActive() {
      const orders = await fetchOrders();
      return orders.find(isAssigned) ?? null;
    },
    async getById(id: string) {
      const orders = await fetchOrders();
      const found = orders.find((order) => order.id === id);
      if (!found) throw new AppError("الطلب غير موجود", "validation");
      return found;
    },
    async accept(id: string) {
      return patchStatus(id, BACKEND_STATUS.accepted);
    },
    async reject(_id: string) {
      // The backend has no explicit reject; the order simply stays in the pool.
      return;
    },
    async advanceStatus(id: string) {
      const orders = await fetchOrders();
      const current = orders.find((order) => order.id === id);
      const next = NEXT_STATUS[current?.status ?? "accepted"] ?? "delivered";
      return patchStatus(id, BACKEND_STATUS[next]);
    },
    async listHistory(cursor = 0) {
      const orders = await fetchOrders();
      return paginate(
        orders.filter((order) => order.status === "delivered" || order.status === "cancelled"),
        cursor,
      );
    },
  },

  earnings: {
    async getSummary(range: EarningsRange): Promise<EarningsSummary> {
      const orders = (await fetchOrders()).filter(
        (order) => order.status === "delivered" && withinRange(order.createdAt, range),
      );
      const base = sumPayouts(orders);
      const buckets = new Map<string, number>();
      for (const order of orders) {
        const label = new Date(order.createdAt).toLocaleDateString("ar-EG", {
          weekday: range === "today" ? undefined : "short",
          hour: range === "today" ? "2-digit" : undefined,
        });
        buckets.set(label, (buckets.get(label) ?? 0) + order.driverPayout);
      }
      return {
        range,
        total: base,
        deliveries: orders.length,
        tips: 0,
        bonus: 0,
        base,
        series: [...buckets].map(([label, amount]) => ({ label, amount })),
      };
    },
    async getWallet(): Promise<Wallet> {
      const delivered = (await fetchOrders()).filter((order) => order.status === "delivered");
      const transactions: WalletTransaction[] = delivered.map((order) => ({
        id: order.id,
        type: "delivery",
        amount: order.driverPayout,
        createdAt: order.createdAt,
        description: `توصيل الطلب ${order.code}`,
      }));
      return {
        balance: sumPayouts(delivered),
        cashInHand: delivered
          .filter((order) => order.paymentMethod === "cash")
          .reduce((total, order) => total + order.total, 0),
        transactions,
      };
    },
      async listWithdrawals() {
      return listWithdrawals();
    },
    async requestWithdrawal(input) {
      await api("/rider/withdrawals", {
        method: "POST",
        body: JSON.stringify(input),
      }).catch(() => undefined);
      return saveWithdrawal(input);
    },
  },

  notifications: {
    async list(cursor = 0): Promise<Page<AppNotification>> {
      const orders = await fetchOrders();
      const items: AppNotification[] = orders.slice(0, 20).map((order) => ({
        id: `order-${order.id}`,
        title: `الطلب ${order.code}`,
        body: `حالة الطلب الحالية: ${order.status}`,
        createdAt: order.createdAt,
        read: order.status === "delivered" || order.status === "cancelled",
        type: "order",
        deepLink: `/orders/${order.id}`,
      }));
      return paginate(items, cursor);
    },
    async markAllRead() {
      return;
    },
  },
};
