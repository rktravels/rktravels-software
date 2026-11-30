// RK Travels - Progressive Web App Service Worker
// Automatically updates when new deployments occur and ensures freshness

const CACHE_VERSION = 'rktravels-v1.0.1';
const CACHE_NAME = `rktravels-cache-${CACHE_VERSION}`;

// Essential static assets to pre-cache on install
const PRECACHE_ASSETS = [
  '/login',
  '/manifest.json',
  '/icon-192x192.png',
  '/icon-512x512.png',
  '/icon-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/app-icon.png',
];

// 1. Install Event: Cache essential assets & immediately activate without waiting
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS).catch((err) => console.warn('Pre-cache warn:', err)))
      .then(() => self.skipWaiting())
  );
});

// 2. Activate Event: Clear obsolete caches & immediately claim all clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((existingCache) => {
            if (existingCache !== CACHE_NAME) {
              console.log('[PWA] Removing obsolete cache:', existingCache);
              return caches.delete(existingCache);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// 3. Message Listener: Support explicit skipWaiting call from client
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// 4. Fetch Event: Network-First for HTML/pages, Stale-While-Revalidate for static assets
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests and browser extensions
  if (request.method !== 'GET' || !url.protocol.startsWith('http')) {
    return;
  }

  // Bypass service worker caching for API calls, Firebase, and auth endpoints
  if (
    url.pathname.startsWith('/api/') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('googleapis') ||
    url.hostname.includes('imagekit.io')
  ) {
    return;
  }

  // Strategy A: HTML navigation requests (pages) -> NETWORK FIRST
  // Ensures new deployments are immediately shown to users when online
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // If offline, serve from cache
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) return cachedResponse;
            return caches.match('/login');
          });
        })
    );
    return;
  }

  // Strategy B: Static assets (Next.js bundles, images, icons, CSS) -> STALE-WHILE-REVALIDATE
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.match(/\.(png|jpg|jpeg|svg|gif|webp|ico|woff|woff2|ttf|css|js)$/)
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, responseClone);
              });
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }
});
