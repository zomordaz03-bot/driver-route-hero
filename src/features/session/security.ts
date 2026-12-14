import { useEffect } from "react";
import { localStore, secureStorage, sessionStore } from "@/lib/storage";
import { clearPendingRegistration } from "@/features/verification/pending-documents";
import { clearOrderProofs } from "@/features/orders/proof-photo";

/**
 * Session hygiene for the driver app: activity tracking, re-auth gating and a
 * single place to wipe sensitive local data on logout/deletion.
 */
const LAST_ACTIVE_KEY = "driver.security.lastActive";
const REAUTH_KEY = "driver.security.reauthAt";
const SENSITIVE_KEY = "driver.security.maskSensitive";
const DEVICE_KEY = "driver.security.device";

export const REAUTH_WINDOW_MS = 15 * 60 * 1000;

export function touchSession() {
  localStore.set(LAST_ACTIVE_KEY, Date.now());
}

export function lastActiveAt(): number | null {
  return localStore.get<number>(LAST_ACTIVE_KEY);
}

export function isSessionExpired(): boolean {
  // Inactivity never revokes sign-in. Only the live auth server can revoke it.
  return false;
}

export function markReauthenticated() {
  sessionStore.set(REAUTH_KEY, Date.now());
}

export function isRecentlyReauthenticated(): boolean {
  const at = sessionStore.get<number>(REAUTH_KEY);
  return at !== null && Date.now() - at < REAUTH_WINDOW_MS;
}

export function maskSensitive(): boolean {
  return localStore.get<boolean>(SENSITIVE_KEY) === true;
}

export function setMaskSensitive(value: boolean) {
  localStore.set(SENSITIVE_KEY, value);
}

/** Masks a phone/IBAN-like value when the privacy switch is on. */
export function maskValue(value: string, masked = maskSensitive()): string {
  if (!masked || value.length <= 4) return value;
  return `${"•".repeat(Math.max(3, value.length - 4))}${value.slice(-4)}`;
}

export type DeviceInfo = { id: string; label: string; firstSeen: string; lastSeen: string };

export function currentDevice(): DeviceInfo {
  const existing = localStore.get<DeviceInfo>(DEVICE_KEY);
  const label =
    typeof navigator === "undefined" ? "Unknown device" : navigator.userAgent.slice(0, 60);
  const now = new Date().toISOString();
  const device: DeviceInfo = existing
    ? { ...existing, lastSeen: now, label }
    : { id: `dev-${Math.random().toString(36).slice(2, 10)}`, label, firstSeen: now, lastSeen: now };
  localStore.set(DEVICE_KEY, device);
  return device;
}

/** Wipes every local artefact that could leak driver data on a shared phone. */
export function wipeLocalData() {
  clearPendingRegistration();
  clearOrderProofs();
  for (const key of [
    "driver.profile",
    "driver.socialRegistration",
    "driver.profileOverrides",
    "driver.notificationCenter",
    "driver.earningsLedger",
    "driver.withdrawals",
    "driver.supportTickets",
    "driver.orderProgress",
    "driver.pendingCashConfirmation",
    "aho.verification.snapshot",
    LAST_ACTIVE_KEY,
  ]) {
    localStore.remove(key);
  }
  secureStorage.clearToken();
}

/** Keeps the idle timestamp fresh while the app is in use. */
export function useSessionActivity() {
  useEffect(() => {
    touchSession();
    const timer = window.setInterval(touchSession, 60_000);
    window.addEventListener("focus", touchSession);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", touchSession);
    };
  }, []);

  return false;
}
