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
 * Opens the shared SSE stream once (mounted in the authenticated layout) and
 * refreshes the order-related caches whenever the backend reports a change.
 */
export function useRealtimeOrders() {
  const qc = useQueryClient();
  const mock = useMockMode();

  useEffect(() => {
    if (mock) return;
    return subscribeRealtime((event) => {
      if (event.type !== "orders") return;
      void qc.invalidateQueries({ queryKey: ["orders"] });
      void qc.invalidateQueries({ queryKey: queryKeys.notifications });
    });
  }, [qc, mock]);
}
