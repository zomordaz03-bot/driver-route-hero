/* Driver app service worker: notifications + deep linking. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/* Last unhandled notification intent, claimed by the app on boot. */
let pendingDeepLink = null;

function setPending(deepLink) {
  pendingDeepLink = { deepLink, at: Date.now() };
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "claim-deep-link") return;
  const fresh = pendingDeepLink && Date.now() - pendingDeepLink.at < 120000;
  const deepLink = fresh ? pendingDeepLink.deepLink : null;
  pendingDeepLink = null;
  const reply = { type: "deep-link", deepLink };
  if (event.ports && event.ports[0]) event.ports[0].postMessage(reply);
  else if (event.source) event.source.postMessage(reply);
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    payload = { title: "مندوب أهو", body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "مندوب أهو";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: payload.body || "",
      icon: "/favicon.png",
      badge: "/favicon.png",
      dir: "rtl",
      lang: "ar",
      tag: payload.tag,
      renotify: Boolean(payload.tag),
      vibrate: [120, 60, 120],
      requireInteraction: payload.requireInteraction === true,
      data: { deepLink: payload.deepLink || "/home" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const deepLink = (event.notification.data && event.notification.data.deepLink) || "/home";
  setPending(deepLink);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      // Prefer a window already sitting on the target route (device unlock case).
      const onTarget = clientList.find((client) => {
        try {
          return new URL(client.url).pathname === deepLink;
        } catch (_) {
          return false;
        }
      });
      if (onTarget && "focus" in onTarget) {
        pendingDeepLink = null;
        return onTarget.focus();
      }

      // Otherwise hand the intent to any live window; the app queues it if the
      // page is still hydrating after coming back from the background.
      for (const client of clientList) client.postMessage({ type: "deep-link", deepLink });
      const focusable = clientList.find((client) => "focus" in client);
      if (focusable) return focusable.focus();

      // Cold start: open straight on the deep link.
      return self.clients.openWindow(deepLink);
    }),
  );
});

