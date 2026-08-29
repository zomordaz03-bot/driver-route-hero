/* Firebase Cloud Messaging background worker (separate from the app shell worker). */
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp(Object.fromEntries(new URL(self.location).searchParams));
const messaging = firebase.messaging();

/* Last unhandled notification intent, claimed by the app on boot (cold start
   after a background tap: the page may not be hydrated when we postMessage). */
let pendingDeepLink = null;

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

messaging.onBackgroundMessage((payload) => {
  const data = payload.data || {};
  const title = (payload.notification && payload.notification.title) || data.title || "إشعار جديد";
  const body = (payload.notification && payload.notification.body) || data.body || "";
  const deepLink = data.deepLink || data.path || "/home";
  self.registration.showNotification(title, {
    body,
    icon: "/favicon.png",
    badge: "/favicon.png",
    dir: "rtl",
    lang: "ar",
    tag: data.tag || deepLink,
    data: { deepLink },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const deepLink = (event.notification.data && event.notification.data.deepLink) || "/home";
  pendingDeepLink = { deepLink, at: Date.now() };
  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const sameOrigin = clientList.filter((client) => {
        try {
          return new URL(client.url).origin === self.location.origin;
        } catch (_) {
          return false;
        }
      });

      // Already sitting on the target route (device unlock case).
      const onTarget = sameOrigin.find((client) => {
        try {
          return new URL(client.url).pathname === new URL(deepLink, self.location.origin).pathname;
        } catch (_) {
          return false;
        }
      });
      if (onTarget) {
        pendingDeepLink = null;
        return onTarget.focus();
      }

      for (const client of sameOrigin) client.postMessage({ type: "deep-link", deepLink });
      const focusable = sameOrigin.find((client) => "focus" in client);
      if (focusable) return focusable.focus();

      // Cold start: open straight on the deep link.
      return self.clients.openWindow(deepLink);
    })(),
  );
});
