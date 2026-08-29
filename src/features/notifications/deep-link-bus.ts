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

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
      const data = event.data as { type?: string; deepLink?: string } | null;
      if (data?.type === "deep-link") pushDeepLink(data.deepLink);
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
