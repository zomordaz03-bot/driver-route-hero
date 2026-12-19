import { api } from "@/data/api/http";
import { pushDeepLink } from "./deep-link-bus";
import { isAppleCallbackLink } from "@/features/session/social-auth";
import { savedLocale } from "@/i18n/locale-policy";

/**
 * Firebase Cloud Messaging registration for the driver app.
 *
 * Web  : registers `/firebase-messaging-sw.js` and gets a web push token.
 * iOS  : APNs tokens are produced by the native shell (Capacitor) and pushed
 *        into `window.__AHO_NATIVE_PUSH_TOKEN__` / a `aho-push-token` event.
 * Both paths end at `registerDeviceToken`, so the backend targets one table.
 */

export type FcmStatus =
  | { status: "registered"; token: string; platform: "web" | "ios" | "android" }
  | { status: "not-configured" | "unsupported" | "open-in-new-tab" | "denied" | "error" };

const appId = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"] as string | undefined;
const vapidKey = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY"] as
  | string
  | undefined;

const firebaseConfig = {
  apiKey: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY"] as string | undefined,
  projectId: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID"] as string | undefined,
  appId,
  messagingSenderId: appId?.split(":")[1] ?? "",
};

/** Fired when the native POST_NOTIFICATIONS prompt is denied on Android. */
export const NOTIFICATION_PERMISSION_DENIED_EVENT = "aho-notification-permission-denied";
const NOTIF_ASKED_KEY = "aho.notifPermission.askedAt";

function notifyPermissionDenied(canAskAgain: boolean) {
  window.dispatchEvent(
    new CustomEvent(NOTIFICATION_PERMISSION_DENIED_EVENT, { detail: { canAskAgain } }),
  );
}

/**
 * Android 13+ requires a runtime POST_NOTIFICATIONS prompt. Called on first
 * native launch (and from the denial dialog's retry). Returns true when the
 * permission is granted.
 */
export async function requestNativeNotificationPermission(): Promise<boolean> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return false;
    const { PushNotifications } = await import("@capacitor/push-notifications");

    const current = await PushNotifications.checkPermissions();
    if (current.receive === "granted") return true;

    // Android returns "prompt-with-rationale" after a first denial and
    // "denied" once the user picked "Don't ask again".
    const canAskAgain = current.receive === "prompt" || current.receive === "prompt-with-rationale";
    const askedBefore = localStorage.getItem(NOTIF_ASKED_KEY) !== null;
    if (askedBefore && current.receive === "denied") {
      notifyPermissionDenied(false);
      return false;
    }

    localStorage.setItem(NOTIF_ASKED_KEY, String(Date.now()));
    const req = await PushNotifications.requestPermissions();
    if (req.receive === "granted") return true;
    notifyPermissionDenied(canAskAgain);
    return false;
  } catch {
    return false; // web preview / plugin missing
  }
}

export function isFcmConfigured() {
  return Boolean(
    firebaseConfig.apiKey && firebaseConfig.projectId && appId && vapidKey && firebaseConfig.messagingSenderId,
  );
}

const DEVICE_ID_KEY = "aho.deviceId";

/** Stable device ID — the v4 push upsert keys devices by it. */
function stableDeviceId(): string {
  const existing = localStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;
  const id = globalThis.crypto?.randomUUID?.() ?? `dev-${Date.now()}`;
  localStorage.setItem(DEVICE_ID_KEY, id);
  return id;
}

/**
 * Sends the device token to the backend so it can target this device.
 * handover v4 (2026-09-03): the upsert carries platform, stable device ID,
 * app version, locale, and the APNs environment for iOS.
 */
export async function registerDeviceToken(
  token: string,
  platform: "web" | "ios" | "android",
): Promise<boolean> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    let appVersion = "web";
    if (Capacitor.isNativePlatform()) {
      const { App } = await import("@capacitor/app");
      appVersion = (await App.getInfo()).version;
    }
    await api("/rider/devices", {
      method: "POST",
      body: JSON.stringify({
        token,
        platform,
        provider: platform === "ios" ? "apns" : "fcm",
        deviceId: stableDeviceId(),
        appVersion,
        locale: savedLocale(),
        ...(platform === "ios"
          ? { apnsEnvironment: import.meta.env.DEV ? "sandbox" : "production" }
          : {}),
      }),

    });
    return true;
  } catch {
    return false;
  }
}

/**
 * True only when the Android shell exposes `AhoNative.hasFirebase()` and it
 * reports google-services.json was bundled. Older shells lack the bridge, so
 * they safely skip native push registration instead of crashing.
 */
export function nativeHasFirebase(): boolean {
  try {
    const bridge = (window as unknown as { AhoNative?: { hasFirebase?: () => boolean } }).AhoNative;
    return bridge?.hasFirebase?.() === true;
  } catch {
    return false;
  }
}

/** Captures a native (Capacitor) APNs/FCM token when the shell provides one. */
export function listenForNativePushToken(): () => void {
  if (typeof window === "undefined") return () => undefined;
  const cleanups: Array<() => void> = [];

  // 1) Real Capacitor plugin (installed native build).
  void (async () => {
    try {
      const { Capacitor } = await import("@capacitor/core");
      if (!Capacitor.isNativePlatform()) return;
      const platform = Capacitor.getPlatform() === "ios" ? "ios" : "android";

      // Custom URL scheme / App Links (aho-driver://orders/123 or https://…/orders/123)
      try {
        const { App } = await import("@capacitor/app");
        const handle = await App.addListener("appUrlOpen", ({ url }) => {
          // The Apple sign-in hand-off carries one-time tokens for the native plugin, never a route.
          if (isAppleCallbackLink(url)) return;
          if (url.startsWith("http")) {
            pushDeepLink(url);
            return;
          }
          // Custom scheme: aho-driver://orders/123 -> /orders/123
          const rest = url.split("://")[1] ?? "";
          pushDeepLink(rest ? `/${rest.replace(/^\/+/, "")}` : null);
        });
        cleanups.push(() => void handle.remove());
      } catch {
        // @capacitor/app missing in this shell.
      }

      // Android: PushNotifications.register() hard-crashes the whole app when
      // the build has no google-services.json (FirebaseApp not initialised).
      // Only register when the native shell confirms Firebase is bundled.
      if (platform === "android" && !nativeHasFirebase()) return;

      const { PushNotifications } = await import("@capacitor/push-notifications");

      // First native launch: ask for POST_NOTIFICATIONS up front; on denial
      // the Arabic explainer dialog appears via the dispatched event.
      if (!(await requestNativeNotificationPermission())) return;
      // High-importance channels so new-order pushes ring and vibrate with the screen off.
      // "aho_orders_ring" plays the bundled 30-second ring (res/raw/aho_order_ring) so a
      // closed app keeps ringing for the whole offer countdown; the server selects it with
      // android.notification.channel_id. "aho_orders" stays for pushes already sent to it.
      if (platform === "android") {
        await PushNotifications.createChannel({
          id: "aho_orders_ring", name: "رنين الطلبات الجديدة", description: "نغمة عالية ومستمرة لحد ما ترد على الطلب",
          importance: 5, visibility: 1, vibration: true, lights: true, lightColor: "#FFC107", sound: "aho_order_ring",
        }).catch(() => undefined);
        await PushNotifications.createChannel({
          id: "aho_orders", name: "طلبات جديدة", description: "رنين واهتزاز قوي عند وصول طلب",
          importance: 5, visibility: 1, vibration: true, lights: true, lightColor: "#FFC107",
        }).catch(() => undefined);
      }
      await PushNotifications.addListener("registration", (token) => {
        void registerDeviceToken(token.value, platform);
      });
      // Tap on a notification: works from background AND from a cold start —
      // the plugin replays the launch intent once a listener is attached.
      await PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
        const data = (action.notification.data ?? {}) as Record<string, string>;
        pushDeepLink(data["deepLink"] ?? data["path"] ?? null);
      });
      // Foreground delivery (app open): Android/iOS suppress the tray banner,
      // so surface it in-app through the same channel the web path uses.
      await PushNotifications.addListener("pushNotificationReceived", (notification) => {
        const data = (notification.data ?? {}) as Record<string, string>;
        window.dispatchEvent(
          new CustomEvent("aho-push-message", {
            detail: {
              title: notification.title ?? data["title"] ?? "إشعار جديد",
              body: notification.body ?? data["body"] ?? "",
              deepLink: data["deepLink"] ?? data["path"] ?? "/home",
            },
          }),
        );
      });
      await PushNotifications.register();
      cleanups.push(() => void PushNotifications.removeAllListeners());
    } catch {
      // Plugin unavailable (web preview) — fall through to the event bridge.
    }
  })();

  // 2) Event bridge for custom shells that inject tokens manually.
  const bridge = window as unknown as {
    __AHO_NATIVE_PUSH_TOKEN__?: { token: string; platform: "ios" | "android" };
  };
  const existing = bridge.__AHO_NATIVE_PUSH_TOKEN__;
  if (existing?.token) void registerDeviceToken(existing.token, existing.platform);

  const handler = (event: Event) => {
    const detail = (event as CustomEvent<{ token?: string; platform?: "ios" | "android" }>).detail;
    if (detail?.token) void registerDeviceToken(detail.token, detail.platform ?? "android");
  };
  window.addEventListener("aho-push-token", handler);
  cleanups.push(() => window.removeEventListener("aho-push-token", handler));

  return () => cleanups.forEach((fn) => fn());
}

/** Must be called from a user gesture — browsers ignore silent permission requests. */
export async function enableFcmPush(): Promise<FcmStatus> {
  if (!isFcmConfigured()) return { status: "not-configured" };
  if (typeof window === "undefined" || !("Notification" in window)) return { status: "unsupported" };

  try {
    const { isSupported, getMessaging, getToken, onMessage } = await import("firebase/messaging");
    if (!(await isSupported())) return { status: "unsupported" };
    if (window.top !== window.self) return { status: "open-in-new-tab" };

    const permission =
      Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission !== "granted") return { status: "denied" };

    const { initializeApp, getApps } = await import("firebase/app");
    const query = new URLSearchParams(firebaseConfig as Record<string, string>).toString();
    const serviceWorkerRegistration = await navigator.serviceWorker.register(
      `/firebase-messaging-sw.js?${query}`,
    );
    const app = getApps()[0] ?? initializeApp(firebaseConfig as Record<string, string>);
    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey: vapidKey as string, serviceWorkerRegistration });
    if (!token) return { status: "denied" };

    // Foreground pushes still need to reach the UI.
    onMessage(messaging, (payload) => {
      const data = payload.data ?? {};
      window.dispatchEvent(
        new CustomEvent("aho-push-message", {
          detail: {
            title: payload.notification?.title ?? data["title"] ?? "إشعار جديد",
            body: payload.notification?.body ?? data["body"] ?? "",
            deepLink: data["deepLink"] ?? data["path"] ?? "/home",
          },
        }),
      );
    });

    await registerDeviceToken(token, "web");
    return { status: "registered", token, platform: "web" };
  } catch {
    return { status: "error" };
  }
}

/** Arabic copy for each non-success status. */
export function fcmStatusMessage(status: FcmStatus["status"]): string {
  switch (status) {
    case "registered":
      return "تم تفعيل الإشعارات على هذا الجهاز";
    case "not-configured":
      return "إشعارات Firebase غير مضبوطة بعد — التطبيق يستخدم إشعارات المتصفح المحلية";
    case "unsupported":
      return "هذا المتصفح لا يدعم الإشعارات في الخلفية";
    case "open-in-new-tab":
      return "افتح التطبيق في تبويب مستقل لتفعيل الإشعارات";
    case "denied":
      return "تم رفض إذن الإشعارات — فعّله من إعدادات المتصفح";
    default:
      return "تعذّر تفعيل الإشعارات الآن، حاول مرة أخرى";
  }
}
