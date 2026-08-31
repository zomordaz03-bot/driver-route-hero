/**
 * تحويلات المستحق من الهاب إلى حساب المندوب.
 *
 * عند تأكيد التوريد في شاشة «مستحقات الهاب» يُحوَّل عائد المندوب فعليًا
 * إلى رصيده عبر دفتر الأرباح (payout entry)، ويظهر في شاشة الأرباح
 * تحت «مدفوعات وصلت فعلًا».
 */

import { localStore } from "@/lib/storage";
import type { HubDueRow } from "./hub-payments";

const KEY = "driver.hubTransfers";
const EVENT = "driver:hub-transfers-changed";

export type HubTransfer = {
  id: string;
  orderId: string;
  orderCode: string;
  hubId: string | null;
  hubName: string;
  /** المبلغ الذي وصل لحساب المندوب */
  amount: number;
  /** المبلغ المورَّد للهاب في نفس العملية */
  hubNet: number;
  method: string;
  createdAt: string;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function listHubTransfers(): HubTransfer[] {
  return (localStore.get<HubTransfer[]>(KEY) ?? []).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function transferredForOrder(orderId: string): HubTransfer | null {
  return listHubTransfers().find((t) => t.orderId === orderId) ?? null;
}

export function hubTransfersTotal(hubId?: string | null): number {
  return round2(
    listHubTransfers()
      .filter((t) => (hubId ? t.hubId === hubId : true))
      .reduce((s, t) => s + t.amount, 0),
  );
}

/** تنفيذ التحويل فعليًا لحساب المندوب */
export function transferHubDue(row: HubDueRow, method = "instapay"): HubTransfer | null {
  if (row.riderPayout <= 0) return null;
  const existing = transferredForOrder(row.orderId);
  if (existing) return existing;

  const transfer: HubTransfer = {
    id: `htr-${row.orderId}`,
    orderId: row.orderId,
    orderCode: row.orderCode,
    hubId: row.hubId,
    hubName: row.hubName ?? "غير محدد",
    amount: round2(row.riderPayout),
    hubNet: round2(row.netDue),
    method,
    createdAt: new Date().toISOString(),
  };
  localStore.set(KEY, [transfer, ...listHubTransfers()]);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT));
  return transfer;
}

export function subscribeHubTransfers(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
