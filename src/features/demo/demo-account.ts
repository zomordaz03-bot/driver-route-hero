import { localStore, secureStorage } from "@/lib/storage";
import type { LedgerEntry } from "@/data/earnings-ledger";
import type { CenterNotification } from "@/data/notification-center";
import type { Session, WithdrawalRequest } from "@/data/types";
import { makeDriver } from "@/data/mock/fixtures";

/**
 * Ready-made demo rider account.
 * Seeds every local store the app reads (ledger, wallet payouts, notification
 * centre, onboarding flags) and flips the data source to the mock backend so
 * all screens have realistic content without a live rider account.
 */

const SEED_FLAG = "driver.demo.seeded";

function hoursAgo(h: number) {
  return new Date(Date.now() - h * 3600_000).toISOString();
}

function seedLedger() {
  const entries: LedgerEntry[] = [
    {
      id: "demo-delivery-1",
      orderId: "ord_1040",
      orderCode: "#9240",
      type: "delivery",
      amount: 46,
      createdAt: hoursAgo(2),
      description: "توصيل الطلب #9240",
    },
    {
      id: "demo-bonus-1",
      orderId: "ord_1040",
      orderCode: "#9240",
      type: "bonus",
      amount: 8,
      createdAt: hoursAgo(2),
      description: "حافز مسافة للطلب #9240",
    },
    {
      id: "demo-cash-1",
      orderId: "ord_1041",
      orderCode: "#9241",
      type: "cash_collected",
      amount: 180,
      createdAt: hoursAgo(5),
      description: "تحصيل نقدي للطلب #9241",
    },
    {
      id: "demo-delivery-2",
      orderId: "ord_1041",
      orderCode: "#9241",
      type: "delivery",
      amount: 39,
      createdAt: hoursAgo(5),
      description: "توصيل الطلب #9241",
    },
    {
      id: "demo-compensation-1",
      orderId: "ord_1042",
      orderCode: "#9242",
      type: "compensation",
      amount: 12.5,
      createdAt: hoursAgo(9),
      description: "تعويض إلغاء — العميل لم يرد — الطلب #9242",
    },
  ];
  localStore.set("driver.earningsLedger", entries);
}

function seedWithdrawals() {
  const requests: WithdrawalRequest[] = [
    {
      id: "demo-wd-1",
      amount: 500,
      method: "instapay",
      destination: "ahmed@instapay",
      status: "pending",
      createdAt: hoursAgo(6),
    },
    {
      id: "demo-wd-2",
      amount: 750,
      method: "bank",
      destination: "EG9400010001****4421",
      status: "paid",
      createdAt: hoursAgo(72),
    },
  ];
  localStore.set("driver.wallet.withdrawals", requests);
}

function seedNotifications() {
  const items: CenterNotification[] = [
    {
      id: "demo-n-1",
      title: "طلب جديد قريب منك",
      body: "طلب من مطعم البركة على بعد 1.2 كم.",
      createdAt: hoursAgo(0.2),
      read: false,
      category: "order_new",
      deepLink: "/orders/available",
    },
    {
      id: "demo-n-2",
      title: "تم تسليم الطلب #9240",
      body: "تمت إضافة 54 ج.م إلى محفظتك.",
      createdAt: hoursAgo(2),
      read: false,
      category: "earnings",
      deepLink: "/wallet",
    },
    {
      id: "demo-n-3",
      title: "حافز ساعات الذروة",
      body: "أكمل 10 طلبات اليوم واحصل على 100 ج.م إضافية.",
      createdAt: hoursAgo(8),
      read: true,
      category: "promo",
    },
    {
      id: "demo-n-4",
      title: "تحديث سياسة التوصيل",
      body: "راجع قواعد التسليم الجديدة في مركز الدعم.",
      createdAt: hoursAgo(30),
      read: true,
      category: "system",
      deepLink: "/support",
    },
  ];
  localStore.set("driver.notificationCenter", items);
}

/** Enables demo mode and creates a signed-in demo session payload. */
export function enterDemoMode(): Session {
  if (!import.meta.env.DEV) throw new Error("Demo mode is disabled in production.");
  localStore.set("driver.useMockData", true);
  localStore.set("driver.onboarded", true);

  if (!localStore.get<boolean>(SEED_FLAG)) {
    seedLedger();
    seedWithdrawals();
    seedNotifications();
    localStore.set(SEED_FLAG, true);
  }

  const driver = {
    ...makeDriver(),
    availability: "online" as const,
    email: "demo.rider@aho.app",
    completionRate: 0.97,
  };

  secureStorage.setToken(`demo.${driver.id}.token`);
  localStore.set("driver.profile", driver);
  return { token: `demo.${driver.id}.token`, driver };
}

export function isDemoMode() {
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  return window.localStorage.getItem("driver.useMockData") === "true";
}
