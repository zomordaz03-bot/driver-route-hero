import { useCallback, useSyncExternalStore } from "react";
import { localStore } from "@/lib/storage";

export type NotificationCategory =
  | "order_new"
  | "order_accepted"
  | "order_cancelled"
  | "customer"
  | "restaurant"
  | "earnings"
  | "promo"
  | "system";

export type CenterNotification = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  category: NotificationCategory;
  deepLink?: string;
};

const KEY = "driver.notificationCenter";
const MAX_ITEMS = 120;

let cache: CenterNotification[] | null = null;
const listeners = new Set<() => void>();

function read(): CenterNotification[] {
  if (cache) return cache;
  cache = localStore.get<CenterNotification[]>(KEY) ?? [];
  return cache;
}

function write(next: CenterNotification[]) {
  cache = next.slice(0, MAX_ITEMS);
  localStore.set(KEY, cache);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function listNotifications(): CenterNotification[] {
  return read();
}

/** Appends a notification; the same `id` is never stored twice. */
export function pushNotification(
  input: Omit<CenterNotification, "createdAt" | "read"> & { createdAt?: string },
): CenterNotification[] {
  const existing = read();
  if (existing.some((item) => item.id === input.id)) return existing;
  const entry: CenterNotification = {
    ...input,
    createdAt: input.createdAt ?? new Date().toISOString(),
    read: false,
  };
  const next = [entry, ...existing];
  write(next);
  return next;
}

export function markNotificationRead(id: string) {
  write(read().map((item) => (item.id === id ? { ...item, read: true } : item)));
}

export function markAllNotificationsRead() {
  write(read().map((item) => ({ ...item, read: true })));
}

export function clearNotifications() {
  write([]);
}

/** Reactive view of the local notification center. */
const NO_NOTIFICATIONS: CenterNotification[] = [];
const EMPTY_NOTIFICATIONS = () => NO_NOTIFICATIONS;

export function useNotificationCenter() {
  const items = useSyncExternalStore(subscribe, read, EMPTY_NOTIFICATIONS);
  return {
    items,
    unreadCount: items.filter((item) => !item.read).length,
    markRead: useCallback(markNotificationRead, []),
    markAllRead: useCallback(markAllNotificationsRead, []),
    clear: useCallback(clearNotifications, []),
  };
}
