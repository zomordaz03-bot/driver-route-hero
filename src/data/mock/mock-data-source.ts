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
  OrderStatus,
  Session,
  Wallet,
} from "../types";
import { listWithdrawals, saveWithdrawal } from "@/data/withdrawals-store";
import { localStore } from "@/lib/storage";
import {
  applyLedgerToSummary,
  applyLedgerToWallet,
  recordStatusEarnings,
  recordCancellation,
} from "@/data/earnings-ledger";
import {
  appendStatusEvent,
  availabilityForStatus,
  canTransition,
  nextStatus,
} from "@/features/orders/order-flow";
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

const ACTIVE_KEY = "driver.demo.activeOrder";

/** Persist the in-flight order so a page reload keeps the demo consistent. */
function persistActive(order: Order | null) {
  if (order) localStore.set(ACTIVE_KEY, order);
  else localStore.set(ACTIVE_KEY, null);
}

function initialActive(available: Order[]): Order | null {
  const stored = localStore.get<Order | null>(ACTIVE_KEY);
  if (stored !== null) return stored;
  // First run of the demo account: hand the rider an order already picked up.
  const seed = available[0];
  if (!seed) return null;
  const order = appendStatusEvent(
    appendStatusEvent(appendStatusEvent(appendStatusEvent(seed, "accepted"), "arrived_pickup"), "picked_up"),
    "on_the_way",
  );
  persistActive(order);
  return order;
}

function db(): MockState {
  if (!state) {
    // Keep availability across reloads so the mock behaves like a real backend.
    const cached = localStore.get<{ availability?: DriverAvailability }>("driver.profile");
    const driver = makeDriver();
    const available = makeAvailableOrders();
    const active = initialActive(available);
    state = {
      driver: {
        ...driver,
        availability: active
          ? availabilityForStatus(active.status)
          : (cached?.availability ?? driver.availability),
      },
      available: available.filter((o) => o.id !== active?.id),
      active,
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

export const mockDataSource: DataSource = {
  auth: {
    async login({ identifier, password }) {
      if (!identifier || password.length < 4) throw new AppError("بيانات الدخول غير صحيحة", "validation");
      const driver = db().driver;
      return delay<Session>({ token: `mock.${driver.id}.token`, driver });
    },
    async register({ phone, password }) {
      if (!phone || password.length < 4) throw new AppError("بيانات الدخول غير صحيحة", "validation");
      const driver = db().driver;
      return delay<Session>({ token: `mock.${driver.id}.token`, driver });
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
    async requestPasswordReset({ email }) {
      if (!email) throw new AppError("البريد الإلكتروني مطلوب", "validation");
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
      // Only an online driver without an active order is eligible for offers.
      const eligible = s.driver.availability === "online" && s.active === null;
      return delay(paginate(eligible ? s.available : [], cursor));
    },
    async getActive() {
      return delay(db().active);
    },
    async getById(id: string) {
      const s = db();
      const found = [s.active, ...s.available, ...s.history].find((o) => o && o.id === id) ?? null;
      if (!found) throw new AppError("الطلب غير موجود", "validation");
      return delay(found);
    },
    async accept(id: string) {
      const s = db();
      if (s.active) throw new AppError("لديك طلب جارٍ بالفعل", "validation");
      if (s.driver.availability === "offline")
        throw new AppError("لا يمكن قبول الطلبات وأنت غير متصل", "validation");
      const order = s.available.find((o) => o.id === id);
      if (!order) throw new AppError("الطلب لم يعد متاحاً", "validation");
      const accepted = appendStatusEvent(order, "accepted");
      s.available = s.available.filter((o) => o.id !== id);
      s.active = accepted;
      persistActive(accepted);
      s.driver = { ...s.driver, availability: availabilityForStatus("accepted") };
      s.notifications = [
        {
          id: `n-${accepted.id}-accepted`,
          title: `تم قبول الطلب ${accepted.code}`,
          body: "توجه إلى المتجر لاستلام الطلب.",
          createdAt: new Date().toISOString(),
          read: false,
          type: "order",
          deepLink: `/orders/active`,
        },
        ...s.notifications,
      ];
      return delay(accepted);
    },
    async reject(id: string) {
      const s = db();
      const order = s.available.find((o) => o.id === id);
      if (order) s.history = [appendStatusEvent(order, "rejected"), ...s.history];
      s.available = s.available.filter((o) => o.id !== id);
      return delay(undefined);
    },
    async setStatus(id: string, status: OrderStatus) {
      const s = db();
      if (!s.active || s.active.id !== id) throw new AppError("لا يوجد طلب جارٍ بهذا الرقم", "validation");
      if (!canTransition(s.active.status, status))
        throw new AppError("لا يمكن تنفيذ هذه الخطوة من الحالة الحالية", "validation");

      const updated = appendStatusEvent(s.active, status);
      // Earnings are recomputed and journalled on every transition.
      recordStatusEarnings(updated, status);
      s.notifications = [
        {
          id: `n-${updated.id}-${status}`,
          title: `تحديث الطلب ${updated.code}`,
          body: `الحالة الحالية: ${status}`,
          createdAt: new Date().toISOString(),
          read: false,
          type: "order",
          deepLink: `/orders/${updated.id}`,
        },
        ...s.notifications,
      ];

      if (status === "delivered" || status === "cancelled") {
        s.history = [updated, ...s.history];
        s.active = null;
        persistActive(null);
        s.driver = { ...s.driver, availability: "online" };
      } else {
        s.active = updated;
        persistActive(updated);
        s.driver = { ...s.driver, availability: availabilityForStatus(status) };
      }
      return delay(updated);
    },
    async cancel(id: string, reason?: string, reasonCode?: string) {
      const before = db().active;
      const cashCollected =
        !!before && ["picked_up", "on_the_way", "arrived_customer"].includes(before.status);
      const cancelled = await mockDataSource.orders.setStatus(id, "cancelled");
      recordCancellation(cancelled, { reason, reasonCode, cashCollected });
      return cancelled;
    },
    async advanceStatus(id: string) {
      const s = db();
      if (!s.active || s.active.id !== id) throw new AppError("لا يوجد طلب جارٍ", "validation");
      const next = nextStatus(s.active.status);
      if (!next) throw new AppError("الطلب في حالته النهائية", "validation");
      return mockDataSource.orders.setStatus(id, next);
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
      return delay(applyLedgerToSummary(summary, range));
    },
    async getWallet() {
      return delay(applyLedgerToWallet(db().wallet));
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
