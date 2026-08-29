/* Driver app service worker: notifications + deep linking. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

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
      if (onTarget && "focus" in onTarget) return onTarget.focus();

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

