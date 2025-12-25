const CACHE_NAME = 'pacman-v3-cache';
const CORE_FILES = [
    '/',
    '/index.html',
    '/manifest.json',
    '/favicon.svg',
    '/favicon.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            console.log('📦 SW: Caching core files');
            // Cache files individually to handle missing files gracefully
            for (const url of CORE_FILES) {
                try {
                    await cache.add(url);
                } catch (err) {
                    console.warn(`📦 SW: Could not cache ${url}:`, err.message);
                }
            }
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('🧹 SW: Clearing old cache', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    // Cache First Strategy for everything
    event.respondWith(
        caches.match(event.request).then((response) => {
            if (response) {
                return response; // Hit
            }
            return fetch(event.request).then((networkResponse) => {
                // Cache new files on the fly (e.g. tone.js chunks)
                if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
                    return networkResponse;
                }
                const responseToCache = networkResponse.clone();
                caches.open(CACHE_NAME).then((cache) => {
                    cache.put(event.request, responseToCache);
                });
                return networkResponse;
            });
        })
    );
});
