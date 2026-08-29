/**
 * Deep-link bus.
 *
 * Notification clicks can arrive at any moment: while the app is focused, while
 * it sits in the background, right after the device unlocks, or during the cold
 * boot that follows `clients.openWindow()`. A listener that only exists inside a
 * mounted screen loses every message that lands before hydration, so the bus
 * installs a service-worker listener at module scope, queues whatever arrives,
 * and replays the queue to the router as soon as a consumer subscribes.
 */

const QUEUE: string[] = [];
const subscribers = new Set<(path: string) => void>();
let installed = false;

/** Deep links are plain in-app paths; absolute URLs are reduced to their path. */
export function normalizeDeepLink(url: string | undefined | null): string | null {
  if (!url) return null;
  try {
    const parsed = url.startsWith("http") ? new URL(url) : null;
    const path = parsed ? `${parsed.pathname}${parsed.search}` : url;
    return path.startsWith("/") ? path : null;
  } catch {
    return null;
  }
}

function emit(path: string) {
  if (subscribers.size === 0) {
    // Nothing listening yet (cold start / pre-hydration) — keep the latest intent.
    if (QUEUE[QUEUE.length - 1] !== path) QUEUE.push(path);
    return;
  }
  for (const subscriber of subscribers) subscriber(path);
}

/** Feeds a deep link into the bus from any source (SW message, push, URL param). */
export function pushDeepLink(url: string | undefined | null) {
  const path = normalizeDeepLink(url);
  if (path) emit(path);
}

/** Asks the service worker for an intent that fired before this page existed. */
function claimPending() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  void navigator.serviceWorker.ready
    .then((registration) => {
      const target = navigator.serviceWorker.controller ?? registration.active;
      if (!target) return;
      const channel = new MessageChannel();
      channel.port1.onmessage = (event: MessageEvent) => {
        const data = event.data as { deepLink?: string | null } | null;
        pushDeepLink(data?.deepLink ?? null);
      };
      target.postMessage({ type: "claim-deep-link" }, [channel.port2]);
    })
    .catch(() => undefined);
}

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
      const data = event.data as { type?: string; deepLink?: string } | null;
      if (data?.type === "deep-link") pushDeepLink(data.deepLink);
    });
    claimPending();
    // Returning from lock screen / background: pick up anything missed.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") claimPending();
    });
  }

  // Cold start through openWindow(): /orders/x?dl=1 or /?deepLink=/orders/x
  const params = new URLSearchParams(window.location.search);
  pushDeepLink(params.get("deepLink"));
}


install();

/**
 * Subscribes to deep links and immediately replays anything queued while the
 * app was closed, locked, or still hydrating.
 */
export function subscribeDeepLinks(handler: (path: string) => void): () => void {
  install();
  subscribers.add(handler);
  const pending = QUEUE.splice(0, QUEUE.length);
  for (const path of pending) handler(path);
  return () => {
    subscribers.delete(handler);
  };
}

const PENDING_KEY = "aho.deepLink.pending";

/** Paths that never require a session; a deep link to anything else must wait. */
const PUBLIC_PREFIXES = ["/login", "/otp", "/register", "/onboarding", "/forgot-password"];

export function isPublicDeepLink(path: string) {
  return PUBLIC_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}?`) || path.startsWith(`${prefix}/`));
}

/**
 * A notification tapped while signed out (or before the token is restored)
 * would otherwise die on the auth redirect. Park it and resume after login.
 */
export function storePendingDeepLink(path: string) {
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    // storage disabled — the link is simply dropped
  }
}

/** Returns (and clears) a parked deep link that is still fresh (30 minutes). */
export function takePendingDeepLink(): string | null {
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(PENDING_KEY);
    const parsed = JSON.parse(raw) as { path?: string; at?: number };
    if (!parsed.path || !parsed.at || Date.now() - parsed.at > 30 * 60 * 1000) return null;
    return normalizeDeepLink(parsed.path);
  } catch {
    return null;
  }
}
