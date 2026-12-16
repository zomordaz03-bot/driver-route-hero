import { localStore } from "@/lib/storage";
import type { EarningsRange, EarningsSummary, Order, OrderStatus, Wallet, WalletTransaction } from "./types";

/**
 * Deterministic earnings engine.
 *
 * Payout is recomputed from the order itself (never from a running total), and
 * every lifecycle transition writes an immutable ledger entry. Wallet, earnings
 * summaries and order history all read from the same ledger, so a status change
 * shows up everywhere at once.
 */

const KEY = "driver.earningsLedger";

/** Extra paid per km beyond the free radius. */
const DISTANCE_FREE_KM = 3;
const PER_EXTRA_KM = 2;

export type LedgerEntry = {
  id: string;
  orderId: string;
  orderCode: string;
  type: WalletTransaction["type"];
  amount: number;
  createdAt: string;
  description: string;
};

export type OrderEarnings = {
  base: number;
  distanceBonus: number;
  extra: number;
  total: number;
  cashToCollect: number;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Full payout breakdown for a single order — pure, no side effects. */
export function computeOrderEarnings(order: Order): OrderEarnings {
  const base = round2(order.deliveryFee);
  const distanceBonus = round2(Math.max(0, order.distanceKm - DISTANCE_FREE_KM) * PER_EXTRA_KM);
  const extra = round2(Math.max(0, order.driverPayout - base));
  return {
    base,
    distanceBonus,
    extra,
    total: round2(base + distanceBonus + extra),
    cashToCollect: order.paymentMethod === "cash" ? round2(order.total) : 0,
  };
}

function read(): LedgerEntry[] {
  return localStore.get<LedgerEntry[]>(KEY) ?? [];
}

function write(entries: LedgerEntry[]) {
  localStore.set(KEY, entries);
}

export function readLedger(): LedgerEntry[] {
  return read().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Records the earnings impact of a lifecycle transition.
 * Idempotent: an entry id is derived from the order and the entry kind.
 */
export function recordStatusEarnings(order: Order, status: OrderStatus): LedgerEntry[] {
  const now = new Date().toISOString();
  const money = computeOrderEarnings(order);
  let entries = read();

  const upsert = (entry: LedgerEntry) => {
    if (entries.some((existing) => existing.id === entry.id)) return;
    entries = [entry, ...entries];
  };

  if (status === "picked_up" && money.cashToCollect > 0) {
    upsert({
      id: `cash-${order.id}`,
      orderId: order.id,
      orderCode: order.code,
      type: "cash_collected",
      amount: money.cashToCollect,
      createdAt: now,
      description: `تحصيل نقدي للطلب ${order.code}`,
    });
  }

  if (status === "delivered") {
    upsert({
      id: `delivery-${order.id}`,
      orderId: order.id,
      orderCode: order.code,
      type: "delivery",
      amount: round2(money.base + money.extra),
      createdAt: now,
      description: `توصيل الطلب ${order.code}`,
    });
    if (money.distanceBonus > 0) {
      upsert({
        id: `bonus-${order.id}`,
        orderId: order.id,
        orderCode: order.code,
        type: "bonus",
        amount: money.distanceBonus,
        createdAt: now,
        description: `حافز مسافة للطلب ${order.code}`,
      });
    }
  }

  if (status === "cancelled" || status === "rejected") {
    // A cancelled order pays nothing and returns no cash liability.
    entries = entries.filter((entry) => entry.orderId !== order.id);
  }

  write(entries);
  return entries;
}

/**
 * Cancellation compensation policy.
 * `rate` is the share of the base delivery fee paid to the rider, and
 * `returnCash` reverses any cash liability recorded at pickup.
 */
const CANCEL_POLICY: Record<string, { rate: number; label: string }> = {
  customer_unreachable: { rate: 0.5, label: "تعويض إلغاء — العميل لم يرد" },
  store_closed: { rate: 0.5, label: "تعويض إلغاء — المتجر مغلق" },
  wrong_address: { rate: 0.5, label: "تعويض إلغاء — عنوان غير صحيح" },
  vehicle_issue: { rate: 0, label: "" },
  other: { rate: 0, label: "" },
};

/** Minimum compensation paid whenever the policy grants any. */
const MIN_COMPENSATION = 5;

export type CancellationInput = {
  reasonCode?: string | undefined;
  reason?: string | undefined;
  /** Cash was already collected from the store/customer before cancelling. */
  cashCollected?: boolean;
};

/**
 * Applies the wallet impact of a cancellation: clears unpaid entries for the
 * order, returns any cash liability, and credits compensation when the
 * cancellation reason is not the rider's fault.
 */
export function recordCancellation(order: Order, input: CancellationInput = {}): LedgerEntry[] {
  const now = new Date().toISOString();
  const money = computeOrderEarnings(order);
  const hadCash = input.cashCollected && money.cashToCollect > 0;
  const policy = CANCEL_POLICY[input.reasonCode ?? "other"] ?? CANCEL_POLICY["other"]!;

  // Drop payout entries only; the cash collection stays visible and is
  // reversed by an explicit return line so the history tells the full story.
  let entries = read().filter(
    (entry) =>
      entry.orderId !== order.id ||
      entry.type === "cash_collected" ||
      entry.type === "cash_return",
  );

  if (hadCash && !entries.some((entry) => entry.id === `cash-return-${order.id}`)) {
    entries = [
      {
        id: `cash-return-${order.id}`,
        orderId: order.id,
        orderCode: order.code,
        type: "cash_return",
        amount: money.cashToCollect,
        createdAt: now,
        description: `إرجاع نقدية الطلب ${order.code}`,
      },
      ...entries,
    ];
  }

  const compensation =
    policy.rate > 0 ? round2(Math.max(MIN_COMPENSATION, money.base * policy.rate)) : 0;

  if (compensation > 0) {
    entries = [
      {
        id: `compensation-${order.id}`,
        orderId: order.id,
        orderCode: order.code,
        type: "compensation",
        amount: compensation,
        createdAt: now,
        description: `${policy.label} — الطلب ${order.code}`,
      },
      ...entries,
    ];
  }

  write(entries);
  return entries;
}

export function ledgerForOrder(orderId: string): LedgerEntry[] {
  return read().filter((entry) => entry.orderId === orderId);
}

/** Payout already credited for an order (0 until it is delivered). */
export function creditedPayout(orderId: string): number {
  return round2(
    ledgerForOrder(orderId)
      .filter((entry) => entry.type === "delivery" || entry.type === "bonus")
      .reduce((total, entry) => total + entry.amount, 0),
  );
}

function toTransaction(entry: LedgerEntry): WalletTransaction {
  return {
    id: entry.id,
    type: entry.type,
    // Cash handed back leaves the rider's balance sheet.
    amount: entry.type === "cash_return" ? -entry.amount : entry.amount,
    createdAt: entry.createdAt,
    description: entry.description,
  };
}

/** Merges ledger entries on top of a backend/base wallet snapshot. */
export function applyLedgerToWallet(base: Wallet, settledOrderIds: Iterable<string> = []): Wallet {
  const entries = readLedger();
  const known = new Set(base.transactions.map((tx) => tx.id));
  const settled = new Set(settledOrderIds);
  const fresh = entries.filter((entry) => !known.has(entry.id) && !settled.has(entry.orderId));

  const earned = fresh
    .filter(
      (entry) =>
        entry.type === "delivery" || entry.type === "bonus" || entry.type === "compensation",
    )
    .reduce((total, entry) => total + entry.amount, 0);
  const cash = fresh.reduce((total, entry) => {
    if (entry.type === "cash_collected") return total + entry.amount;
    if (entry.type === "cash_return") return total - entry.amount;
    return total;
  }, 0);

  return {
    balance: round2(base.balance + earned),
    cashInHand: round2(base.cashInHand + cash),
    transactions: [...fresh.map(toTransaction), ...base.transactions].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
  };
}

export function rangeStart(range: EarningsRange): number {
  const now = new Date();
  if (range === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return start.getTime();
  }
  const days = range === "week" ? 7 : 30;
  return now.getTime() - days * 24 * 60 * 60 * 1000;
}

function bucketLabel(iso: string, range: EarningsRange): string {
  const date = new Date(iso);
  if (range === "today")
    return date.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "2-digit", hour12: false }) ;
  if (range === "week") return date.toLocaleDateString("ar-EG-u-nu-latn", { weekday: "short" });
  return date.toLocaleDateString("ar-EG-u-nu-latn", { day: "2-digit", month: "2-digit" });
}

/** Adds ledger earnings to a base summary so a delivery shows up instantly. */
export function applyLedgerToSummary(
  base: EarningsSummary,
  range: EarningsRange,
  settledOrderIds: Iterable<string> = [],
): EarningsSummary {
  const from = rangeStart(range);
  const settled = new Set(settledOrderIds);
  const entries = readLedger().filter(
    (entry) => new Date(entry.createdAt).getTime() >= from && !settled.has(entry.orderId),
  );
  if (!entries.length) return base;

  const delivery = entries.filter((entry) => entry.type === "delivery");
  const bonus = entries.filter(
    (entry) => entry.type === "bonus" || entry.type === "compensation",
  );
  const deliveryTotal = round2(delivery.reduce((total, entry) => total + entry.amount, 0));
  const bonusTotal = round2(bonus.reduce((total, entry) => total + entry.amount, 0));

  const series = [...base.series];
  for (const entry of [...delivery, ...bonus]) {
    const label = bucketLabel(entry.createdAt, range);
    const found = series.find((point) => point.label === label);
    if (found) found.amount = round2(found.amount + entry.amount);
    else series.push({ label, amount: entry.amount });
  }

  return {
    ...base,
    base: round2(base.base + deliveryTotal),
    bonus: round2(base.bonus + bonusTotal),
    total: round2(base.total + deliveryTotal + bonusTotal),
    deliveries: base.deliveries + new Set(delivery.map((entry) => entry.orderId)).size,
    series,
  };
}
