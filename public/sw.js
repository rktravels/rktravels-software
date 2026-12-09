// RK Travels - Progressive Web App Service Worker
// Purges legacy v1.0.3 caches and avoids intercepting Next.js navigations, redirects, or JS/CSS chunks.

const CACHE_VERSION = "rktravels-v1.0.4";
const CACHE_NAME = `rktravels-cache-${CACHE_VERSION}`;

// Only cache static PWA icons/manifest assets (never HTML pages or hashed _next bundles)
const PRECACHE_ASSETS = [
  "/manifest.webmanifest",
  "/logo.png",
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/icon-maskable-512x512.png",
  "/apple-touch-icon.png",
  "/app-icon.png",
];

// 1. Install Event: Pre-cache static PWA icons and activate immediately
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(PRECACHE_ASSETS).catch((err) => console.warn("Pre-cache warn:", err))
      )
      .then(() => self.skipWaiting())
  );
});

// 2. Activate Event: Purge all older caches (like v1.0.3 stale CSS/HTML) & claim clients
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((existingCache) => {
            if (existingCache !== CACHE_NAME) {
              return caches.delete(existingCache);
            }
            return Promise.resolve(false);
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

// 3. Message Listener: Support explicit skipWaiting call
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// 4. Fetch Event: Do NOT intercept HTML navigations, redirects, APIs, or Next.js JS/CSS bundles.
// Only serve static PWA icons/images safely so deployments never cause stale CSS or redirect glitches.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith("http") || url.origin !== self.location.origin) {
    return;
  }

  // Never intercept navigations, RSC requests, APIs, auth routes, or /_next/ bundles
  if (
    request.mode === "navigate" ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/") ||
    url.pathname.startsWith("/clientinvoices") ||
    url.searchParams.has("_rsc")
  ) {
    return;
  }

  // Only cache static PWA image/icon assets
  if (url.pathname.match(/\.(png|jpg|jpeg|svg|gif|webp|ico)$/)) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        });
      })
    );
  }
});
