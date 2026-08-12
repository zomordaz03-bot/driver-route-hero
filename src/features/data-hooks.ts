import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dataSource, queryKeys } from "@/data";
import { withRetry } from "@/data/api/client";
import type { EarningsRange, WithdrawalMethod } from "@/data/types";

export function useAvailableOrders() {
  return useInfiniteQuery({
    queryKey: queryKeys.availableOrders,
    queryFn: ({ pageParam }) => withRetry(() => dataSource.orders.listAvailable(pageParam)),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextCursor,
    refetchInterval: 20_000,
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
  return useQuery({
    queryKey: queryKeys.activeOrder,
    queryFn: () => withRetry(() => dataSource.orders.getActive()),
    refetchInterval: 8_000,
    refetchIntervalInBackground: true,
  });
}

export function useOrder(id: string, live = false) {
  return useQuery({
    queryKey: queryKeys.order(id),
    queryFn: () => withRetry(() => dataSource.orders.getById(id)),
    refetchInterval: live ? 10_000 : false,
    refetchIntervalInBackground: live,
  });
}

export function useOrderActions() {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: queryKeys.wallet });
  };

  const accept = useMutation({
    mutationFn: (id: string) => dataSource.orders.accept(id),
    onSuccess: invalidate,
  });
  const reject = useMutation({
    mutationFn: (id: string) => dataSource.orders.reject(id),
    onSuccess: invalidate,
  });
  const advance = useMutation({
    mutationFn: (id: string) => dataSource.orders.advanceStatus(id),
    onSuccess: invalidate,
  });

  return { accept, reject, advance };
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
