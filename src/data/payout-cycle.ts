/**
 * دورة الصرف الأسبوعية للمندوب.
 *
 * كل أرباح الأسبوع تتجمّع تلقائيًا، وتصبح متاحة للسحب في يوم الصرف
 * (الأحد). أرباح الأسبوع الجاري تظهر كـ"قيد التجميع" حتى تُقفل الدورة.
 */

import { readLedger } from "./earnings-ledger";
import { pendingWithdrawalsTotal } from "./withdrawals-store";

/** يوم الصرف: 0 = الأحد */
export const PAYOUT_WEEKDAY = 0;

const round2 = (n: number) => Math.round(n * 100) / 100;
const DAY = 24 * 60 * 60 * 1000;

/** بداية الدورة الحالية (يوم الصرف الأخير) */
export function currentCycleStart(now = new Date()): Date {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const diff = (start.getDay() - PAYOUT_WEEKDAY + 7) % 7;
  start.setTime(start.getTime() - diff * DAY);
  return start;
}

/** موعد الصرف القادم */
export function nextPayoutDate(now = new Date()): Date {
  return new Date(currentCycleStart(now).getTime() + 7 * DAY);
}

export type PayoutCycle = {
  cycleStart: string;
  nextPayoutAt: string;
  daysUntilPayout: number;
  /** أرباح الأسبوع الجاري — قيد التجميع */
  accruing: number;
  /** أرباح الدورات المقفلة — متاحة للسحب */
  available: number;
  /** مبالغ محجوزة بطلبات سحب قائمة */
  pendingWithdrawals: number;
  /** الصافي القابل للسحب الآن */
  withdrawable: number;
};

const EARNING_TYPES = new Set(["delivery", "bonus", "compensation", "payout", "adjustment"]);

export function payoutCycle(now = new Date()): PayoutCycle {
  const start = currentCycleStart(now).getTime();
  const entries = readLedger().filter((e) => EARNING_TYPES.has(e.type));

  let accruing = 0;
  let closed = 0;
  for (const entry of entries) {
    const at = new Date(entry.createdAt).getTime();
    if (at >= start) accruing += entry.amount;
    else closed += entry.amount;
  }

  const pending = round2(pendingWithdrawalsTotal());
  const available = round2(closed);
  const next = nextPayoutDate(now);

  return {
    cycleStart: new Date(start).toISOString(),
    nextPayoutAt: next.toISOString(),
    daysUntilPayout: Math.max(0, Math.ceil((next.getTime() - now.getTime()) / DAY)),
    accruing: round2(accruing),
    available,
    pendingWithdrawals: pending,
    withdrawable: round2(Math.max(0, available - pending)),
  };
}
