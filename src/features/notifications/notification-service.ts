import { toast } from "sonner";
import type { AppNotification } from "@/data/types";

/**
 * Push-notification infrastructure placeholder.
 * Phase 4 wires a real provider (web push / FCM) behind this same surface,
 * plus deep-link resolution into the router.
 */
export const notificationService = {
  async requestPermission(): Promise<"granted" | "denied" | "unsupported"> {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    const result = await Notification.requestPermission();
    return result === "granted" ? "granted" : "denied";
  },

  /** Foreground presentation of an incoming notification. */
  present(notification: AppNotification, onOpen?: (deepLink: string) => void) {
    toast(notification.title, {
      description: notification.body,
      action: notification.deepLink
        ? { label: "فتح", onClick: () => onOpen?.(notification.deepLink!) }
        : undefined,
    });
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
};
