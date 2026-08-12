import { notificationService } from "./notification-service";
import { isCategoryEnabled } from "./preferences";
import { pushNotification, type NotificationCategory } from "@/data/notification-center";

type Kind = "nav_stopped" | "delivered" | "cancelled";

const TITLES: Record<Kind, string> = {
  nav_stopped: "تم إلغاء التنقل",
  delivered: "تم إنهاء التوصيل",
  cancelled: "تم إلغاء الطلب",
};

const CATEGORIES: Record<Kind, NotificationCategory> = {
  nav_stopped: "system",
  delivered: "earnings",
  cancelled: "order_cancelled",
};

function line(orderCode: string | undefined, reason?: string, note?: string) {
  const parts: string[] = [];
  if (orderCode) parts.push(`طلب #${orderCode}`);
  parts.push(reason ? `السبب: ${reason}` : "بدون سبب محدد");
  if (note && note.trim()) parts.push(`ملاحظة: ${note.trim()}`);
  return parts.join(" — ");
}

/**
 * Fires one system notification (with in-app toast fallback) for the
 * terminal actions of the delivery flow, always carrying the reason.
 */
export function notifyLifecycle(
  kind: Kind,
  input: { orderId: string; orderCode?: string; reason?: string; note?: string },
  onOpen?: (deepLink: string) => void,
) {
  const category = CATEGORIES[kind];
  const title = TITLES[kind];
  const body = line(input.orderCode, input.reason, input.note);
  const deepLink = `/orders/${input.orderId}`;

  pushNotification({ id: `${kind}-${input.orderId}-${Date.now()}`, title, body, category, deepLink });
  if (!isCategoryEnabled(category)) return;

  void notificationService.notify(
    { title, body, deepLink, tag: `${kind}-${input.orderId}`, urgent: kind === "cancelled" },
    onOpen,
  );
}

/** Generic entry point used by order/earnings/promotion alerts. */
export function notifyCategory(input: {
  category: NotificationCategory;
  title: string;
  body: string;
  deepLink?: string;
  id?: string;
  urgent?: boolean;
}) {
  pushNotification({
    id: input.id ?? `${input.category}-${Date.now()}`,
    title: input.title,
    body: input.body,
    category: input.category,
    ...(input.deepLink ? { deepLink: input.deepLink } : {}),
  });
  if (!isCategoryEnabled(input.category)) return;
  void notificationService.notify({
    title: input.title,
    body: input.body,
    ...(input.deepLink ? { deepLink: input.deepLink } : {}),
    ...(input.urgent ? { urgent: true } : {}),
  });
}
