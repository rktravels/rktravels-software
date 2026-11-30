// RK Travels - Progressive Web App Service Worker
// Automatically updates when new deployments occur and ensures freshness

const CACHE_VERSION = 'rktravels-v1.0.3';
const CACHE_NAME = `rktravels-cache-${CACHE_VERSION}`;

// Essential static assets to pre-cache on install
const PRECACHE_ASSETS = [
  '/login',
  '/manifest.json',
  '/logo.png',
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

// 4. Fetch Event: Network-First for HTML/pages & JS code bundles to prevent hydration mismatches
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests and browser extensions
  if (request.method !== 'GET' || !url.protocol.startsWith('http')) {
    return;
  }

  // Bypass service worker caching for API calls, Firebase, ImageKit, and hot-module reload
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.includes('/_next/webpack-hmr') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('googleapis') ||
    url.hostname.includes('imagekit.io')
  ) {
    return;
  }

  // Strategy A: HTML navigation requests (pages) & JavaScript code bundles -> NETWORK FIRST
  // Crucial: Always fetches the freshest code when online so server HTML and client JS always match
  if (
    request.mode === 'navigate' ||
    url.pathname.startsWith('/_next/') ||
    url.pathname.endsWith('.js')
  ) {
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
            if (request.mode === 'navigate') return caches.match('/login');
            return new Response('', { status: 408, headers: { 'Content-Type': 'text/plain' } });
          });
        })
    );
    return;
  }

  // Strategy B: Static media assets (images, icons, fonts) -> Cache First / Stale-While-Revalidate
  if (url.pathname.match(/\.(png|jpg|jpeg|svg|gif|webp|ico|woff|woff2|ttf|css)$/)) {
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
