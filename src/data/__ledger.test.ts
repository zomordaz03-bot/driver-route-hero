import { expect, test, beforeEach } from "vitest";
import { recordCancellation, recordStatusEarnings, applyLedgerToWallet } from "@/data/earnings-ledger";
import type { Order } from "@/data/types";

const store = new Map<string, string>();
const ls = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
};
(globalThis as any).localStorage = ls;
(globalThis as any).window = { localStorage: ls, sessionStorage: ls };

const order = {
  id: "o1", code: "A-1", status: "picked_up", deliveryFee: 20, driverPayout: 20,
  distanceKm: 5, total: 300, paymentMethod: "cash",
} as unknown as Order;

const base = { balance: 100, cashInHand: 0, transactions: [] };
beforeEach(() => localStorage.clear());

test("cash liability then compensated cancellation", () => {
  recordStatusEarnings(order, "picked_up");
  expect(applyLedgerToWallet(base).cashInHand).toBe(300);
  recordCancellation(order, { reasonCode: "store_closed", cashCollected: true });
  const w = applyLedgerToWallet(base);
  expect(w.cashInHand).toBe(0);
  expect(w.balance).toBe(110); // 50% of 20 EGP fee
  expect(w.transactions.map((t) => t.type).sort()).toEqual(["cash_collected", "cash_return", "compensation"]);
});

test("rider-fault cancellation pays nothing", () => {
  recordStatusEarnings(order, "picked_up");
  recordCancellation(order, { reasonCode: "vehicle_issue", cashCollected: true });
  const w = applyLedgerToWallet(base);
  expect(w.balance).toBe(100);
  expect(w.cashInHand).toBe(0);
});

test("delivery credits payout", () => {
  recordStatusEarnings(order, "delivered");
  const w = applyLedgerToWallet(base);
  expect(w.balance).toBe(124); // 20 fee + 2km*2 bonus
});
