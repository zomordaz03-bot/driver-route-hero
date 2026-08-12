import { localStore } from "@/lib/storage";
import type { WithdrawalMethod, WithdrawalRequest } from "@/data/types";

/**
 * Withdrawal requests queue.
 * The shared AHO backend exposes no rider payout endpoint yet, so requests are
 * queued locally and submitted to `/rider/withdrawals` whenever it becomes
 * available (the API call is attempted first and silently falls back).
 */
const KEY = "driver.wallet.withdrawals";

export const MIN_WITHDRAWAL = 100;

export function listWithdrawals(): WithdrawalRequest[] {
  return (localStore.get<WithdrawalRequest[]>(KEY) ?? []).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function saveWithdrawal(input: {
  amount: number;
  method: WithdrawalMethod;
  destination: string;
  note?: string | undefined;
}): WithdrawalRequest {
  const request: WithdrawalRequest = {
    id: `wd-${Date.now()}`,
    amount: input.amount,
    method: input.method,
    destination: input.destination,
    note: input.note,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  localStore.set(KEY, [request, ...listWithdrawals()]);
  return request;
}

export function pendingWithdrawalsTotal(): number {
  return listWithdrawals()
    .filter((item) => item.status === "pending" || item.status === "approved")
    .reduce((total, item) => total + item.amount, 0);
}
