import { AppError } from "../api/client";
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
} from "../types";
import { listWithdrawals, saveWithdrawal } from "@/data/withdrawals-store";
import { localStore } from "@/lib/storage";
import {
  makeAvailableOrders,
  makeDriver,
  makeHistoryOrders,
  makeNotifications,
  makeWallet,
} from "./fixtures";

const PAGE_SIZE = 6;
const LATENCY = 450;

type MockState = {
  driver: Driver;
  available: Order[];
  active: Order | null;
  history: Order[];
  wallet: Wallet;
  notifications: AppNotification[];
};

let state: MockState | null = null;

function db(): MockState {
  if (!state) {
    // Keep availability across reloads so the mock behaves like a real backend.
    const cached = localStore.get<{ availability?: DriverAvailability }>("driver.profile");
    const driver = makeDriver();
    state = {
      driver: cached?.availability ? { ...driver, availability: cached.availability } : driver,
      available: makeAvailableOrders(),
      active: null,
      history: makeHistoryOrders(),
      wallet: makeWallet(),
      notifications: makeNotifications(),
    };
  }
  return state;
}

const delay = <T>(value: T): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), LATENCY));

function paginate<T>(items: T[], cursor = 0): Page<T> {
  const slice = items.slice(cursor, cursor + PAGE_SIZE);
  const next = cursor + PAGE_SIZE;
  return { items: slice, nextCursor: next < items.length ? next : null };
}

const NEXT_STATUS: Record<Order["status"], Order["status"]> = {
  pending: "accepted",
  accepted: "picked_up",
  picked_up: "delivering",
  delivering: "delivered",
  delivered: "delivered",
  cancelled: "cancelled",
};

export const mockDataSource: DataSource = {
  auth: {
    async login({ phone, password }) {
      if (!phone || password.length < 4) throw new AppError("بيانات الدخول غير صحيحة", "validation");
      const driver = db().driver;
      return delay<Session>({ token: `mock.${driver.id}.token`, driver });
    },
    async register({ phone }) {
      if (!phone) throw new AppError("رقم الهاتف مطلوب", "validation");
      return delay({ otpRequired: true as const, phone });
    },
    async requestOtp({ phone }) {
      if (!phone) throw new AppError("رقم الهاتف مطلوب", "validation");
      return delay({ otpRequired: true as const, phone });
    },
    async verifyOtp({ code }) {
      if (code.length !== 6) throw new AppError("الكود غير صحيح", "validation");
      const driver = db().driver;
      return delay<Session>({ token: `mock.${driver.id}.token`, driver });
    },
    async requestPasswordReset({ phone }) {
      if (!phone) throw new AppError("رقم الهاتف مطلوب", "validation");
      return delay({ sent: true as const });
    },
    async logout() {
      return delay(undefined);
    },
  },
  driver: {
    async getProfile() {
      return delay(db().driver);
    },
    async setAvailability(status: DriverAvailability) {
      db().driver = { ...db().driver, availability: status };
      return delay(db().driver);
    },
  },
  orders: {
    async listAvailable(cursor = 0) {
      const s = db();
      const list = s.driver.availability === "online" ? s.available : [];
      return delay(paginate(list, cursor));
    },
    async getActive() {
      return delay(db().active);
    },
    async getById(id: string) {
      const s = db();
      const found =
        [s.active, ...s.available, ...s.history].find((o) => o && o.id === id) ?? null;
      if (!found) throw new AppError("الطلب غير موجود", "validation");
      return delay(found);
    },
    async accept(id: string) {
      const s = db();
      const order = s.available.find((o) => o.id === id);
      if (!order) throw new AppError("الطلب لم يعد متاحاً", "validation");
      const accepted: Order = { ...order, status: "accepted" };
      s.available = s.available.filter((o) => o.id !== id);
      s.active = accepted;
      s.driver = { ...s.driver, availability: "on_delivery" };
      return delay(accepted);
    },
    async reject(id: string) {
      const s = db();
      s.available = s.available.filter((o) => o.id !== id);
      return delay(undefined);
    },
    async advanceStatus(id: string) {
      const s = db();
      if (!s.active || s.active.id !== id) throw new AppError("لا يوجد طلب جاري", "validation");
      const next = NEXT_STATUS[s.active.status];
      const updated: Order = { ...s.active, status: next };
      if (next === "delivered") {
        s.history = [updated, ...s.history];
        s.active = null;
        s.driver = { ...s.driver, availability: "online" };
        s.wallet = { ...s.wallet, balance: s.wallet.balance + updated.driverPayout };
      } else {
        s.active = updated;
      }
      return delay(updated);
    },
    async listHistory(cursor = 0) {
      return delay(paginate(db().history, cursor));
    },
  },
  earnings: {
    async getSummary(range: EarningsRange) {
      const s = db();
      const factor = range === "today" ? 1 : range === "week" ? 6 : 24;
      const deliveries = 9 * factor;
      const base = 38 * deliveries;
      const tips = 6 * deliveries;
      const bonus = range === "today" ? 50 : range === "week" ? 320 : 1250;
      const labels =
        range === "today"
          ? ["8ص", "10ص", "12م", "2م", "4م", "6م", "8م"]
          : range === "week"
            ? ["سبت", "أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة"]
            : ["أسبوع 1", "أسبوع 2", "أسبوع 3", "أسبوع 4"];
      const summary: EarningsSummary = {
        range,
        total: base + tips + bonus,
        deliveries,
        tips,
        bonus,
        base,
        series: labels.map((label, i) => ({
          label,
          amount: Math.round(((base + tips) / labels.length) * (0.7 + ((i % 4) + 1) * 0.15)),
        })),
      };
      void s;
      return delay(summary);
    },
    async getWallet() {
      return delay(db().wallet);
    },
      async listWithdrawals() {
      return listWithdrawals();
    },
    async requestWithdrawal(input) {
      await delay(undefined);
      return saveWithdrawal(input);
    },
  },

  notifications: {
    async list(cursor = 0) {
      return delay(paginate(db().notifications, cursor));
    },
    async markAllRead() {
      const s = db();
      s.notifications = s.notifications.map((n) => ({ ...n, read: true }));
      return delay(undefined);
    },
  },
};
