import { useEffect, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/data";
import {
  getRealtimeStatus,
  subscribeRealtime,
  subscribeRealtimeStatus,
} from "./order-stream";
import type { RealtimeStatus } from "./order-stream";

function useMockMode() {
  if (typeof window === "undefined") return false;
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

/**
 * Event names shared with the customer app: `order.offered`, `order.updated`,
 * `order.cancelled`. The legacy internal bridge emits a plain `orders` frame,
 * and some backends put the name inside the payload instead of the SSE event.
 */
function eventName(event: { type: string; payload: unknown }): string {
  if (event.type && event.type !== "message") return event.type;
  const payload = event.payload as Record<string, unknown> | null;
  if (payload && typeof payload === "object") {
    const inner = payload["type"] ?? payload["event"];
    if (typeof inner === "string") return inner;
  }
  return event.type;
}

/**
 * Opens the shared SSE stream once (mounted in the authenticated layout) and
 * refreshes the order-related caches whenever the backend reports a change.
 */
export function useRealtimeOrders() {
  const qc = useQueryClient();
  const mock = useMockMode();

  useEffect(() => {
    if (mock) return;
    return subscribeRealtime((event) => {
      const name = eventName(event);
      const isOrderEvent =
        name === "orders" || name.startsWith("order.") || name.startsWith("order_");
      if (!isOrderEvent) return;
      void qc.invalidateQueries({ queryKey: ["orders"] });
      void qc.invalidateQueries({ queryKey: queryKeys.notifications });
    });
  }, [qc, mock]);
}
