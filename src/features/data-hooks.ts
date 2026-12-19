import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dataSource, queryKeys } from "@/data";
import { withRetry } from "@/data/api/client";
import type { EarningsRange, Order, OrderStatus, WithdrawalMethod } from "@/data/types";
import { useSession } from "@/features/session/session-context";
import { useRealtimeLive } from "@/features/realtime/use-realtime-orders";
import { markLocalChange } from "@/features/realtime/event-reconciler";
import { isDriverActivated, requireDriverActivation } from "@/features/session/driver-review-policy";
import { stopOrderRingtone } from "@/features/notifications/order-ringtone";

export function useAvailableOrders() {
  // With the SSE stream up, polling drops to a slow safety net.
  const live = useRealtimeLive();
  const { driver } = useSession();
  return useInfiniteQuery({
    queryKey: queryKeys.availableOrders,
    queryFn: ({ pageParam }) => withRetry(() => dataSource.orders.listAvailable(pageParam)),
    initialPageParam: 0,
    enabled: isDriverActivated(driver),
    getNextPageParam: (last) => last.nextCursor,
    refetchInterval: live ? 15_000 : 4_000,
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
  const { driver, updateDriver } = useSession();

  // Every lifecycle change refreshes orders, wallet and the driver status badge.
  const invalidate = async () => {
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: queryKeys.wallet });
    void qc.invalidateQueries({ queryKey: ["earnings"] });
    void qc.invalidateQueries({ queryKey: queryKeys.notifications });
    const profile = await dataSource.driver.getProfile().catch(() => null);
    if (profile) updateDriver(profile);
  };

  // The v4 status endpoint is the single source of truth: it validates the
  // transition and fans the lifecycle event out to the customer app. We only
  // remember the local echo so the shared stream cannot notify twice.
  const fanOut = (order: { id: string; status: OrderStatus }) => {
    markLocalChange(order.id, order.status);
  };

  // Reflect an accepted transition immediately in the visible screen. The
  // following invalidation still reconciles the result with the backend.
  const syncActiveOrder = (order: Order) => {
    qc.setQueryData(queryKeys.activeOrder, order.status === "delivered" || order.status === "cancelled" ? null : order);
    qc.setQueryData(queryKeys.order(order.id), order);
  };

  const accept = useMutation({
    mutationFn: (id: string) => {
      requireDriverActivation(driver);
      return dataSource.orders.accept(id);
    },
    // The driver answered the offer: the alert has done its job.
    onMutate: () => stopOrderRingtone(),
    onSuccess: async (order) => {
      syncActiveOrder(order);
      fanOut(order);
      await invalidate();
    },
    onError: () => qc.invalidateQueries({ queryKey: ["orders"] }),
  });
  const reject = useMutation({
    mutationFn: (input: string | { id: string; reason: string }) =>
      typeof input === "string" ? dataSource.orders.reject(input) : dataSource.orders.reject(input.id, input.reason),
    onMutate: () => stopOrderRingtone(),
    onSuccess: invalidate,
  });
  const advance = useMutation({
    mutationFn: (id: string) => dataSource.orders.advanceStatus(id),
    onSuccess: async (order) => {
      syncActiveOrder(order);
      fanOut(order);
      await invalidate();
    },
  });
  const setStatus = useMutation({
    mutationFn: (input: { id: string; status: OrderStatus }) =>
      dataSource.orders.setStatus(input.id, input.status),
    onSuccess: async (order) => {
      syncActiveOrder(order);
      fanOut(order);
      await invalidate();
    },
  });
  const cancel = useMutation({
    mutationFn: (input: { id: string; reason?: string; reasonCode?: string }) =>
      dataSource.orders.cancel(input.id, input.reason, input.reasonCode),
    onSuccess: async (order) => {
      syncActiveOrder(order);
      fanOut(order);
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
  const live = useRealtimeLive();
  return useQuery({
    queryKey: queryKeys.wallet,
    queryFn: () => withRetry(() => dataSource.earnings.getWallet()),
    refetchInterval: live ? 60_000 : 15_000,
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
