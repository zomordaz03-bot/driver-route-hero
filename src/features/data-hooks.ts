import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dataSource, queryKeys } from "@/data";
import { withRetry } from "@/data/api/client";
import type { EarningsRange } from "@/data/types";

export function useAvailableOrders() {
  return useInfiniteQuery({
    queryKey: queryKeys.availableOrders,
    queryFn: ({ pageParam }) => withRetry(() => dataSource.orders.listAvailable(pageParam)),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextCursor,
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
  });
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: queryKeys.order(id),
    queryFn: () => withRetry(() => dataSource.orders.getById(id)),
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
