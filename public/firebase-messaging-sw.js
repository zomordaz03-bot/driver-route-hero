/* Firebase Cloud Messaging background worker (separate from the app shell worker). */
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp(Object.fromEntries(new URL(self.location).searchParams));
const messaging = firebase.messaging();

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
  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clientList) {
        if (new URL(client.url).origin === self.location.origin) {
          client.postMessage({ type: "deep-link", deepLink });
          return client.focus();
        }
      }
      return self.clients.openWindow(deepLink);
    })(),
  );
});
