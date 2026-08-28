import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dataSource, queryKeys } from "@/data";
import { withRetry } from "@/data/api/client";
import type { EarningsRange, OrderStatus, WithdrawalMethod } from "@/data/types";
import { useSession } from "@/features/session/session-context";
import { useRealtimeLive } from "@/features/realtime/use-realtime-orders";
import { markLocalChange } from "@/features/realtime/event-reconciler";
import { notifyCustomerOrderEvent } from "@/data/api/rider-api";

export function useAvailableOrders() {
  // With the SSE stream up, polling drops to a slow safety net.
  const live = useRealtimeLive();
  return useInfiniteQuery({
    queryKey: queryKeys.availableOrders,
    queryFn: ({ pageParam }) => withRetry(() => dataSource.orders.listAvailable(pageParam)),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextCursor,
    refetchInterval: live ? 120_000 : 20_000,
    refetchIntervalInBackground: true,
  });
}

export function useOrderHistory() {
  return useInfiniteQuery({
    queryKey: queryKeys.history,
    queryFn: ({ pageParam }) => withRetry(() => dataSource.orders.listHistory(pageParam)),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useActiveOrder() {
  const live = useRealtimeLive();
  return useQuery({
    queryKey: queryKeys.activeOrder,
    queryFn: () => withRetry(() => dataSource.orders.getActive()),
    refetchInterval: live ? 60_000 : 8_000,
    refetchIntervalInBackground: true,
  });
}

export function useOrder(id: string, live = false) {
  const streaming = useRealtimeLive();
  return useQuery({
    queryKey: queryKeys.order(id),
    queryFn: () => withRetry(() => dataSource.orders.getById(id)),
    refetchInterval: live ? (streaming ? 60_000 : 10_000) : false,
    refetchIntervalInBackground: live,
  });
}

export function useOrderActions() {
  const qc = useQueryClient();
  const { updateDriver } = useSession();

  // Every lifecycle change refreshes orders, wallet and the driver status badge.
  const invalidate = async () => {
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: queryKeys.wallet });
    void qc.invalidateQueries({ queryKey: ["earnings"] });
    void qc.invalidateQueries({ queryKey: queryKeys.notifications });
    const profile = await dataSource.driver.getProfile().catch(() => null);
    if (profile) updateDriver(profile);
  };

  // Locally-initiated change: remember it (so the realtime echo does not
  // double-notify) and ask the backend to push the customer-side notification.
  const fanOut = (
    order: { id: string; status: OrderStatus },
    event: "order.offered" | "order.updated" | "order.cancelled",
    reason?: string,
  ) => {
    markLocalChange(order.id, order.status);
    // Demo/mock mode has no backend to fan out to.
    if (typeof window !== "undefined" && window.localStorage.getItem("driver.useMockData") === "true") return;
    void notifyCustomerOrderEvent({
      orderId: order.id,
      event,
      status: order.status,
      ...(reason ? { reason } : {}),
    });
  };

  const accept = useMutation({
    mutationFn: (id: string) => dataSource.orders.accept(id),
    onSuccess: async (order) => {
      fanOut(order, "order.updated");
      await invalidate();
    },
  });
  const reject = useMutation({
    mutationFn: (id: string) => dataSource.orders.reject(id),
    onSuccess: invalidate,
  });
  const advance = useMutation({
    mutationFn: (id: string) => dataSource.orders.advanceStatus(id),
    onSuccess: async (order) => {
      fanOut(order, "order.updated");
      await invalidate();
    },
  });
  const setStatus = useMutation({
    mutationFn: (input: { id: string; status: OrderStatus }) =>
      dataSource.orders.setStatus(input.id, input.status),
    onSuccess: async (order) => {
      fanOut(order, "order.updated");
      await invalidate();
    },
  });
  const cancel = useMutation({
    mutationFn: (input: { id: string; reason?: string; reasonCode?: string }) =>
      dataSource.orders.cancel(input.id, input.reason, input.reasonCode),
    onSuccess: async (order, input) => {
      fanOut(order, "order.cancelled", input.reason);
      await invalidate();
    },
  });

  return { accept, reject, advance, setStatus, cancel };
}

export function useEarnings(range: EarningsRange) {
  return useQuery({
    queryKey: queryKeys.earnings(range),
    queryFn: () => withRetry(() => dataSource.earnings.getSummary(range)),
  });
}

export function useWallet() {
  return useQuery({
    queryKey: queryKeys.wallet,
    queryFn: () => withRetry(() => dataSource.earnings.getWallet()),
  });
}

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: queryKeys.notifications,
    queryFn: ({ pageParam }) => withRetry(() => dataSource.notifications.list(pageParam)),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => dataSource.notifications.markAllRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}

export function useWithdrawals() {
  return useQuery({
    queryKey: queryKeys.withdrawals,
    queryFn: () => dataSource.earnings.listWithdrawals(),
  });
}

export function useRequestWithdrawal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      amount: number;
      method: WithdrawalMethod;
      destination: string;
      note?: string;
    }) => dataSource.earnings.requestWithdrawal(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.withdrawals });
      void qc.invalidateQueries({ queryKey: queryKeys.wallet });
    },
  });
}
