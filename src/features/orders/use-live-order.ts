import { useEffect, useRef, useState } from "react";
import type { Order, OrderStatus } from "@/data/types";

/** Fires once whenever the order status changes to a new value. */
export function useOrderStatusChange(
  order: Order | null | undefined,
  onChange: (status: OrderStatus, previous: OrderStatus) => void,
) {
  const previous = useRef<OrderStatus | null>(null);
  const handler = useRef(onChange);
  handler.current = onChange;

  useEffect(() => {
    if (!order) return;
    const last = previous.current;
    previous.current = order.status;
    if (last && last !== order.status) handler.current(order.status, last);
  }, [order?.id, order?.status, order]);
}

/** Human readable "updated x ago" label that ticks every second. */
export function useUpdatedAgo(updatedAt: number | undefined) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!updatedAt) return "";
  const seconds = Math.max(0, Math.round((now - updatedAt) / 1000));
  if (seconds < 5) return "الآن";
  if (seconds < 60) return `منذ ${seconds} ثانية`;
  const minutes = Math.round(seconds / 60);
  return `منذ ${minutes} دقيقة`;
}
