import { localizeText } from "@/i18n/localize-text";
import type { OrderStatus } from "@/data/types";
import { useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useActionableOffers } from "@/features/orders/use-actionable-offers";
import { useActiveOrder } from "@/features/data-hooks";
import { notificationService, registerServiceWorker } from "./notification-service";
import { useSession } from "@/features/session/session-context";
import { ringDurationFor, startOrderRingtone, stopOrderRingtone, unlockOrderRingtone } from "./order-ringtone";

const SEEN_ORDERS_KEY = "driver.notifications.seenOrders";
const LAST_STATUS_KEY = "driver.notifications.lastStatus";

function readSet(key: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

/**
 * Watches live backend data and raises real notifications:
 * new available orders and active-order status changes, both deep-linked.
 */
export function useOrderAlerts() {
  const navigate = useNavigate();
  const { driver } = useSession();
  const { query: available, orders: actionable } = useActionableOffers();
  const active = useActiveOrder();
  const bootstrapped = useRef(false);

  // Service worker registration; deep-link routing lives in <DeepLinkRouter />.
  useEffect(() => {
    void registerServiceWorker();
  }, []);

  // Any tap unlocks sound for later offers. The ring itself keeps going until the
  // driver accepts or declines, the offer disappears or its countdown ends.
  useEffect(() => {
    const onTouch = () => unlockOrderRingtone();
    window.addEventListener("pointerdown", onTouch, { capture: true });
    return () => { window.removeEventListener("pointerdown", onTouch, { capture: true }); stopOrderRingtone(); };
  }, []);

  // New available orders
  useEffect(() => {
    if (driver?.documentsVerified !== true) return;
    // Ring only for offers the driver will find and can accept in Available Orders.
    const orders = actionable;
    if (available.isPending) return;
    const seen = readSet(SEEN_ORDERS_KEY);
    if (!bootstrapped.current) {
      bootstrapped.current = true;
      localStorage.setItem(SEEN_ORDERS_KEY, JSON.stringify(orders.map((o) => o.id)));
      return;
    }
    const fresh = orders.filter((order) => !seen.has(order.id));
    if (fresh.length > 0 && !active.data) startOrderRingtone(ringDurationFor(fresh.map((order) => order.offerExpiresAt)));
    for (const order of fresh.slice(0, 3)) {
      void notificationService.notify(
        {
          title: "طلب جديد متاح 🚀",
          body: `${order.store.name} · ${order.distanceKm} كم · ${order.driverPayout} ج.م`,
          deepLink: `/orders/available`,
          tag: `order-${order.id}`,
          urgent: true,
        },
        (path) => void navigate({ to: path }),
      );
    }
    if (fresh.length > 0) {
      localStorage.setItem(SEEN_ORDERS_KEY, JSON.stringify(orders.map((o) => o.id)));
    }
  }, [actionable, available.isPending, active.data, driver?.documentsVerified, navigate]);

  // Nothing left to answer: the offer was taken, declined, expired or accepted.
  const openOffers = actionable.length;
  const hasActive = Boolean(active.data);
  useEffect(() => {
    if (hasActive || openOffers === 0) stopOrderRingtone();
  }, [openOffers, hasActive]);

  // Active order status transitions
  useEffect(() => {
    const order = active.data;
    if (!order) return;
    const key = `${LAST_STATUS_KEY}.${order.id}`;
    const previous = localStorage.getItem(key);
    localStorage.setItem(key, order.status);
    if (!previous || previous === order.status) return;
    // Same normalized status the order screen shows, one wording per status.
    const labels: Record<OrderStatus, string> = {
      pending: "الطلب في انتظار التأكيد",
      offered: "عرض طلب جديد",
      accepted: "تم تأكيد الطلب — توجّه للمتجر",
      arriving_pickup: "في الطريق للمتجر",
      arrived_pickup: "وصلت إلى المتجر",
      picked_up: "تم استلام الطلب من المتجر",
      on_the_way: "الطلب في الطريق للعميل",
      arrived_customer: "وصلت إلى العميل",
      delivered: "تم تسليم الطلب بنجاح ✅",
      cancelled: "تم إلغاء الطلب",
      rejected: "تم رفض الطلب",
    };
    void notificationService.notify(
      {
        title: `الطلب ${order.code}`,
        body: localizeText(labels[order.status]),
        deepLink: `/orders/${order.id}`,
        tag: `status-${order.id}`,
      },
      (path) => void navigate({ to: path }),
    );
  }, [active.data, navigate]);

  // Ask once, after the driver is signed in and online
  useEffect(() => {
    if (!driver) return;
    if (notificationService.permission !== "default" || notificationService.hasAsked()) return;
    const timer = setTimeout(() => void notificationService.requestPermission(), 4000);
    return () => clearTimeout(timer);
  }, [driver]);

  // Native (Capacitor/APNs) token capture + FCM foreground messages
  useEffect(() => {
    if (!driver) return;
    let stopNative = () => undefined as void;
    void import("./fcm").then(({ listenForNativePushToken }) => {
      stopNative = listenForNativePushToken();
    });
    const onForeground = (event: Event) => {
      const detail = (event as CustomEvent<{ title: string; body: string; deepLink: string }>).detail;
      if (!detail) return;
      if (driver.documentsVerified !== true && detail.deepLink.startsWith("/orders")) return;
      if (detail.deepLink.startsWith("/orders/available")) startOrderRingtone();
      void notificationService.notify(
        { title: detail.title, body: detail.body, deepLink: detail.deepLink },
        (path) => void navigate({ to: path }),
      );
    };
    window.addEventListener("aho-push-message", onForeground);
    return () => {
      stopNative();
      window.removeEventListener("aho-push-message", onForeground);
    };
  }, [driver, navigate]);
}

