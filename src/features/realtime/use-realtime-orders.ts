import { useEffect, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/data";
import { notifyCategory } from "@/features/notifications/lifecycle-alerts";
import {
  getRealtimeStatus,
  subscribeRealtime,
  subscribeRealtimeStatus,
} from "./order-stream";
import type { RealtimeStatus } from "./order-stream";
import { reconcileEvent, type NormalizedOrderEvent } from "./event-reconciler";
import type { NotificationCategory } from "@/data/notification-center";
import type { OrderStatus } from "@/data/types";
import { isOrderPoolSignal } from "./stream-protocol";
import { useSession } from "@/features/session/session-context";

function useMockMode() {
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  return window.localStorage.getItem("driver.useMockData") === "true";
}

/** Live connection status, shared by every screen. */
export function useRealtimeStatus(): RealtimeStatus {
  return useSyncExternalStore(subscribeRealtimeStatus, getRealtimeStatus, () => "idle" as const);
}

/** True when the push stream is healthy, so query polling can stand down. */
export function useRealtimeLive() {
  return useRealtimeStatus() === "live";
}

const STATUS_TEXT: Partial<Record<OrderStatus, string>> = {
  accepted: "تم قبول الطلب",
  arriving_pickup: "في الطريق إلى المتجر",
  arrived_pickup: "وصلت إلى المتجر",
  picked_up: "تم استلام الطلب",
  on_the_way: "في الطريق إلى العميل",
  arrived_customer: "وصلت إلى العميل",
  delivered: "تم تسليم الطلب",
  cancelled: "تم إلغاء الطلب",
  rejected: "تم رفض الطلب",
};

function describe(event: NormalizedOrderEvent): {
  title: string;
  body: string;
  category: NotificationCategory;
  urgent?: boolean;
} {
  const label = event.orderCode ? `طلب #${event.orderCode}` : `طلب ${event.orderId}`;
  const reason =
    typeof event.payload["cancelReason"] === "string"
      ? (event.payload["cancelReason"] as string)
      : typeof event.payload["reason"] === "string"
        ? (event.payload["reason"] as string)
        : undefined;

  if (event.name === "order.offered") {
    return { title: "طلب جديد متاح", body: `${label} — اضغط للاطلاع والقبول`, category: "order_new", urgent: true };
  }
  if (event.name === "order.cancelled") {
    return {
      title: "تم إلغاء الطلب",
      body: reason ? `${label} — السبب: ${reason}` : label,
      category: "order_cancelled",
      urgent: true,
    };
  }
  const status = event.status ? STATUS_TEXT[event.status] : undefined;
  return {
    title: "تحديث حالة الطلب",
    body: status ? `${label} — ${status}` : `${label} — تم تحديث الطلب`,
    category: event.status === "delivered" ? "earnings" : "order_accepted",
  };
}

/**
 * Opens the shared SSE stream once (mounted in the authenticated layout),
 * reconciles duplicate/out-of-order frames coming from the two apps, refreshes
 * the caches and raises the driver notification for every accepted change.
 */
export function useRealtimeOrders() {
  const qc = useQueryClient();
  const mock = useMockMode();
  const { driver } = useSession();

  useEffect(() => {
    if (mock) return;
    return subscribeRealtime((raw) => {
      // أحداث مالية/توثيق مش مرتبطة بطلب — تتعالج قبل مصالحة أحداث الطلبات.
      if (raw.type === "payout.available" || raw.type === "payout.released") {
        void qc.invalidateQueries({ queryKey: queryKeys.wallet });
        void qc.invalidateQueries({ queryKey: ["earnings"] });
        notifyCategory({
          id: `payout-${Date.now()}`,
          title: "دفعة أرباح متاحة",
          body: "تم إتاحة مستحقاتك في المحفظة — تقدر تطلب السحب",
          category: "earnings",
          deepLink: "/wallet",
        });
        return;
      }

      // The polling bridge emits `orders: { at }` without an order id.
      // Refresh even when notification dedupe cannot normalize that frame.
      if (isOrderPoolSignal(raw)) {
        void qc.invalidateQueries({ queryKey: ["orders"] });
        void qc.invalidateQueries({ queryKey: queryKeys.notifications });
      }
      const event = reconcileEvent(raw);
      if (!event) return; // duplicate, stale, or backwards frame

      void qc.invalidateQueries({ queryKey: ["orders"] });
      void qc.invalidateQueries({ queryKey: queryKeys.notifications });

      const info = describe(event);
      if (event.name === "order.offered" && driver?.documentsVerified !== true) return;
      notifyCategory({
        id: `${event.name}-${event.orderId}-${event.status ?? event.at}`,
        title: info.title,
        body: info.body,
        category: info.category,
        deepLink:
          event.name === "order.offered" ? "/orders/available" : `/orders/${event.orderId}`,
        ...(info.urgent ? { urgent: true } : {}),
      });
    });
  }, [qc, mock, driver?.documentsVerified]);
}
