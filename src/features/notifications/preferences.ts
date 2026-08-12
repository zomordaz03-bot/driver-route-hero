import { useCallback, useSyncExternalStore } from "react";
import { localStore } from "@/lib/storage";
import type { NotificationCategory } from "@/data/notification-center";

export type NotificationPreferences = Record<NotificationCategory, boolean> & {
  sound: boolean;
  vibrate: boolean;
};

const KEY = "driver.notificationPrefs";

export const DEFAULT_PREFERENCES: NotificationPreferences = {
  order_new: true,
  order_accepted: true,
  order_cancelled: true,
  customer: true,
  restaurant: true,
  earnings: true,
  promo: false,
  system: true,
  sound: true,
  vibrate: true,
};

let cache: NotificationPreferences | null = null;
const listeners = new Set<() => void>();

function read(): NotificationPreferences {
  if (cache) return cache;
  cache = { ...DEFAULT_PREFERENCES, ...(localStore.get<Partial<NotificationPreferences>>(KEY) ?? {}) };
  return cache;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPreferences(): NotificationPreferences {
  return read();
}

/** True when the driver still wants alerts for this category. */
export function isCategoryEnabled(category: NotificationCategory): boolean {
  return read()[category] !== false;
}

export function setPreference(key: keyof NotificationPreferences, value: boolean) {
  cache = { ...read(), [key]: value };
  localStore.set(KEY, cache);
  for (const listener of listeners) listener();
}

export function useNotificationPreferences() {
  const prefs = useSyncExternalStore(subscribe, read, () => DEFAULT_PREFERENCES);
  return { prefs, setPreference: useCallback(setPreference, []) };
}
