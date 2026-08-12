import { notificationService } from "./notification-service";

type Kind = "nav_stopped" | "delivered" | "cancelled";

const TITLES: Record<Kind, string> = {
  nav_stopped: "تم إلغاء التنقل",
  delivered: "تم إنهاء التوصيل",
  cancelled: "تم إلغاء الطلب",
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
  void notificationService.notify(
    {
      title: TITLES[kind],
      body: line(input.orderCode, input.reason, input.note),
      deepLink: `/orders/${input.orderId}`,
      tag: `${kind}-${input.orderId}`,
      urgent: kind === "cancelled",
    },
    onOpen,
  );
}
