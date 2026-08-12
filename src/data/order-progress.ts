import type { OrderStatus } from "./types";
import { localStore } from "@/lib/storage";
import { BACKEND_STATUS } from "./api/mappers";

/**
 * The AHO backend only knows coarse statuses (accepted / picked_up / delivered).
 * The driver workflow has finer steps (arriving, arrived, on the way…), so the
 * fine-grained step is kept locally and re-applied on top of the backend value.
 * The local step is only trusted while it maps back to the same backend status.
 */

const KEY = "driver.orderProgress";

type ProgressMap = Record<string, { status: OrderStatus; at: string }>;

function read(): ProgressMap {
  return localStore.get<ProgressMap>(KEY) ?? {};
}

export function setLocalProgress(orderId: string, status: OrderStatus) {
  const map = read();
  map[orderId] = { status, at: new Date().toISOString() };
  localStore.set(KEY, map);
}

export function clearLocalProgress(orderId: string) {
  const map = read();
  delete map[orderId];
  localStore.set(KEY, map);
}

export function getLocalProgress(orderId: string) {
  return read()[orderId] ?? null;
}

/** Applies the locally tracked step when it is consistent with the backend status. */
export function mergeLocalStatus(orderId: string, backendStatus: OrderStatus): OrderStatus {
  const local = read()[orderId];
  if (!local) return backendStatus;
  if (BACKEND_STATUS[local.status] !== BACKEND_STATUS[backendStatus]) {
    clearLocalProgress(orderId);
    return backendStatus;
  }
  return local.status;
}
