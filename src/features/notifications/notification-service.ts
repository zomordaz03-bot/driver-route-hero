import { toast } from "sonner";
import type { AppNotification } from "@/data/types";
import { localizeText } from "@/i18n/localize-text";
import { savedLocale, localeDirection } from "@/i18n/locale-policy";

/**
 * Real notification delivery for the driver app.
 * - Registers the service worker so notifications survive background/closed tabs.
 * - Uses the Web Push API when a VAPID key is configured (VITE_VAPID_PUBLIC_KEY),
 *   and always falls back to service-worker notifications triggered by the app.
 * - Every notification carries a deep link that routes straight into the app.
 */

export type PermissionState = "granted" | "denied" | "default" | "unsupported";

const PERMISSION_ASKED_KEY = "driver.notifications.asked";

function supported() {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator
  );
}

let registration: ServiceWorkerRegistration | null = null;

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!supported()) return null;
  if (registration) return registration;
  try {
    registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    return registration;
  } catch {
    return null;
  }
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}

/** Subscribes to Web Push when a VAPID public key is available. */
async function subscribeToPush(reg: ServiceWorkerRegistration) {
  const key = import.meta.env["VITE_VAPID_PUBLIC_KEY"] as string | undefined;
  if (!key) return null;
  try {
    const existing = await reg.pushManager.getSubscription();
    if (existing) return existing;
    return await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key),
    });
  } catch {
    return null;
  }
}

export const notificationService = {
  get permission(): PermissionState {
    if (!supported()) return "unsupported";
    return Notification.permission as PermissionState;
  },

  hasAsked() {
    return typeof window !== "undefined" && localStorage.getItem(PERMISSION_ASKED_KEY) === "1";
  },

  async requestPermission(): Promise<PermissionState> {
    if (!supported()) return "unsupported";
    const result = await Notification.requestPermission();
    localStorage.setItem(PERMISSION_ASKED_KEY, "1");
    if (result === "granted") {
      const reg = await registerServiceWorker();
      if (reg) await subscribeToPush(reg);
      // FCM (web push) registers on top when the Firebase connection exists.
      const { enableFcmPush, isFcmConfigured } = await import("./fcm");
      if (isFcmConfigured()) await enableFcmPush();
    }
    return result as PermissionState;
  },


  /** Shows a system notification (or an in-app toast when permission is missing). */
  async notify(
    input: { title: string; body: string; deepLink?: string; tag?: string; urgent?: boolean },
    onOpen?: (deepLink: string) => void,
  ) {
    const deepLink = input.deepLink ?? "/home";
    const locale = savedLocale();
    const title = localizeText(input.title, locale);
    const body = localizeText(input.body, locale);
    if (supported() && Notification.permission === "granted") {
      const reg = await registerServiceWorker();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: "/favicon.png",
          badge: "/favicon.png",
          dir: localeDirection(locale),
          lang: locale,
          tag: input.tag ?? deepLink,
          requireInteraction: input.urgent === true,
          data: { deepLink },
        } as NotificationOptions);
      }
    }
    toast(title, {
      description: body,
      action: { label: localizeText("فتح", locale), onClick: () => onOpen?.(deepLink) },
    });
  },

  present(notification: AppNotification, onOpen?: (deepLink: string) => void) {
    void this.notify(
      {
        title: notification.title,
        body: notification.body,
        deepLink: notification.deepLink ?? "/home",
        tag: notification.id,
      },
      onOpen,
    );
  },

  /** Deep links are plain in-app paths so the router can consume them directly. */
  resolveDeepLink(url: string): string | null {
    try {
      const path = url.startsWith("http") ? new URL(url).pathname : url;
      return path.startsWith("/") ? path : null;
    } catch {
      return null;
    }
  },

  /** Routes clicks coming from the service worker into the app router. */
  onDeepLink(handler: (path: string) => void) {
    if (!supported()) return () => undefined;
    const listener = (event: MessageEvent) => {
      const data = event.data as { type?: string; deepLink?: string } | null;
      if (data?.type === "deep-link" && data.deepLink) {
        const path = notificationService.resolveDeepLink(data.deepLink);
        if (path) handler(path);
      }
    };
    navigator.serviceWorker.addEventListener("message", listener);
    return () => navigator.serviceWorker.removeEventListener("message", listener);
  },
};
