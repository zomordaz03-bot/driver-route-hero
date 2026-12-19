import { useEffect } from "react";
import { toast } from "sonner";
import type { OrderStatus } from "@/data/types";
import { getTokens, refresh } from "@/data/api/http";
import { locationThrottleSeconds } from "@/data/api/rider-api";
import { useActiveOrder } from "@/features/data-hooks";
import { isDemoMode } from "@/features/demo/demo-account";
import { savedLocale } from "@/i18n/locale-policy";

/**
 * Keeps the customer map and the dashboard moving while the driver is outside
 * the app (Google Maps navigation, locked screen). A native service posts the
 * position on its own, because Android slows requests made by a hidden screen
 * after a few minutes. It runs only between accepting an order and handing it
 * over, with a visible system notification, and is stopped as soon as there is
 * no order in progress.
 */

export const TOKENS_EVENT = "driver:tokens-changed";
const TRACKED: readonly OrderStatus[] = ["accepted", "arriving_pickup", "arrived_pickup", "picked_up", "on_the_way", "arrived_customer"];

export function isTrackedStatus(status: OrderStatus | undefined): boolean {
  return !!status && TRACKED.includes(status);
}

export function trackingLeg(status: OrderStatus): "pickup" | "dropoff" {
  return status === "picked_up" || status === "on_the_way" || status === "arrived_customer" ? "dropoff" : "pickup";
}

/** One fix every 20–30 seconds: the server may slow it down, never below 20s. */
export function trackingIntervalMs(serverSeconds = locationThrottleSeconds()): number {
  return Math.min(30_000, Math.max(20_000, serverSeconds * 1000));
}

export function trackingHeaders(token: string, orderId: string, leg: "pickup" | "dropoff"): Record<string, string> {
  return { Authorization: `Bearer ${token}`, "X-Order-Id": orderId, "X-Order-Leg": leg };
}

/** Seconds until a JWT access token expires; null when the token is opaque. */
export function secondsToExpiry(token: string | undefined, now = Date.now()): number | null {
  const payload = token?.split(".")[1];
  if (!payload) return null;
  try {
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: unknown };
    return typeof json.exp === "number" ? json.exp - Math.floor(now / 1000) : null;
  } catch {
    return null;
  }
}

type Plugin = typeof import("@capgo/background-geolocation").BackgroundGeolocation;

let pluginPromise: Promise<Plugin | null> | null = null;
let running = false;
let lastRenewal = 0;
let warned = false;

function plugin(): Promise<Plugin | null> {
  pluginPromise ??= (async () => {
    try {
      const { Capacitor } = await import("@capacitor/core");
      // Older installed app versions do not carry the tracking service.
      if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("BackgroundGeolocation")) return null;
      return (await import("@capgo/background-geolocation")).BackgroundGeolocation;
    } catch {
      return null;
    }
  })();
  return pluginPromise;
}

/** The service uses the access token it was given, so renew it before it lapses. */
function renewSoon() {
  const now = Date.now();
  if (now - lastRenewal < 60_000) return;
  const left = secondsToExpiry(getTokens()?.accessToken, now);
  if (left === null || left > 300) return;
  lastRenewal = now;
  void refresh();
}

export async function stopBackgroundTracking(): Promise<void> {
  const geo = await plugin();
  if (!geo) return;
  running = false;
  await geo.stop().catch(() => undefined);
}

async function apply(orderId: string, leg: "pickup" | "dropoff"): Promise<void> {
  const geo = await plugin();
  const token = getTokens()?.accessToken;
  if (!geo || !token) return;
  const headers = trackingHeaders(token, orderId, leg);
  if (running) {
    await geo.updateHeaders({ headers }).catch(() => undefined);
    return;
  }
  running = true;
  const ar = savedLocale() === "ar";
  try {
    await geo.start(
      {
        backgroundTitle: ar ? "أهو — توصيل طلب جارٍ" : "AHO — delivery in progress",
        backgroundMessage: ar ? "موقعك يظهر للعميل والإدارة لحد تسليم الطلب" : "Your location is shared with the customer until handover",
        requestPermissions: true,
        stale: false,
        distanceFilter: 0,
        minIntervalMs: trackingIntervalMs(),
        networkFallback: true,
        url: `${window.location.origin}/api/rider-location`,
        headers,
      },
      (_location, error) => {
        if (!error) { renewSoon(); return; }
        if (error.code === "NOT_AUTHORIZED" && !warned) {
          warned = true;
          toast.warning(ar ? "اسمح للتطبيق بالموقع علشان العميل يتابع الطلب" : "Allow location so the customer can follow the order", {
            duration: 10_000,
            action: { label: ar ? "الإعدادات" : "Settings", onClick: () => void geo.openSettings().catch(() => undefined) },
          });
        }
      },
    );
  } catch {
    running = false;
  }
}

/** Mounted once in the signed-in layout. */
export function useBackgroundTracking() {
  const active = useActiveOrder();
  const order = active.data;
  const orderId = order && isTrackedStatus(order.status) ? order.id : null;
  const leg = order && orderId ? trackingLeg(order.status) : null;
  const settled = active.isSuccess;

  useEffect(() => {
    if (isDemoMode()) return;
    if (orderId && leg) { void apply(orderId, leg); return; }
    // Also ends a service left running by an app that was closed mid-delivery.
    if (settled) void stopBackgroundTracking();
  }, [orderId, leg, settled]);

  useEffect(() => {
    if (!orderId || !leg) return;
    const onTokens = () => {
      if (getTokens()?.accessToken) void apply(orderId, leg);
      else void stopBackgroundTracking();
    };
    window.addEventListener(TOKENS_EVENT, onTokens);
    return () => window.removeEventListener(TOKENS_EVENT, onTokens);
  }, [orderId, leg]);
}
