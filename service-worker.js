const CACHE_NAME = "agenda-shell-v42";

const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./state-validation.js",
  "./actions.js",
  "./account.js",
  "./oggi/today-data-core.js",
  "./oggi/today-data-2027-01.js",
  "./oggi/today-data-2027-02.js",
  "./oggi/today-data-2027-03.js",
  "./oggi/today-data-2026-04.js",
  "./oggi/today-data-2027-04.js",
  "./oggi/today-data-2026-05.js",
  "./oggi/today-data-2027-05.js",
  "./oggi/today-data-2026-06.js",
  "./oggi/today-data-2027-06.js",
  "./oggi/today-data-2026-07.js",
  "./oggi/today-data-2027-07.js",
  "./oggi/today-data-2026-08.js",
  "./oggi/today-data-2027-08.js",
  "./oggi/today-data-2026-09.js",
  "./oggi/today-data-2027-09.js",
  "./oggi/today-data-2026-10.js",
  "./oggi/today-data-2027-10.js",
  "./oggi/today-data-2026-11.js",
  "./oggi/today-data-2027-11.js",
  "./oggi/today-data-2026-12.js",
  "./oggi/today-data-2027-12.js",
  "./oggi/today-utils.js",
  "./oggi/today-view.js",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/notification-badge.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

const NETWORK_FIRST_PATHS = new Set([
  "/",
  "/index.html",
  "/app.js",
  "/state-validation.js",
  "/style.css",
  "/manifest.webmanifest"
]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;

  // Non toccare API o Identity/Netlify interni
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/.netlify/")) {
    return;
  }

  const isNavigate = request.mode === "navigate";
  const isNetworkFirstAsset = NETWORK_FIRST_PATHS.has(url.pathname);

  if (isNavigate || isNetworkFirstAsset) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, copy);
              if (isNavigate) cache.put("./index.html", response.clone());
            });
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || caches.match("./index.html");
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "Hai un evento in Digenda." };
  }

  const title = data.title || "Digenda · Sveglia evento";
  const options = {
    body: data.body || "È arrivato il momento del tuo evento.",
    icon: "/icons/icon-192.png",
    badge: "/icons/notification-badge.png",
    tag: data.tag || "digenda-event-alarm",
    renotify: true,
    requireInteraction: true,
    silent: false,
    timestamp: Number(data.timestamp) || Date.now(),
    vibrate: [250, 100, 250],
    data: {
      url: data.url || "/?view=calendar",
      dateISO: data.dateISO || "",
      eventId: data.eventId || ""
    }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || "/?view=calendar", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      for (const client of clients) {
        if (new URL(client.url).origin !== self.location.origin) continue;
        if ("navigate" in client) await client.navigate(targetUrl);
        return client.focus();
      }
      return self.clients.openWindow ? self.clients.openWindow(targetUrl) : undefined;
    })
  );
});
