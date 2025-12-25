const CACHE_NAME = 'pacman-v55-cache';
const URGENT_FILES = [
    '/',
    '/index.html',
    '/src/main.js',
    '/src/game/Game.js',
    '/src/game/Board.js',
    '/src/game/Pacman.js',
    '/src/game/Ghost.js',
    '/src/game/Renderer.js',
    '/src/game/SoundManager.js',
    '/src/game/StatsTracker.js',
    '/src/game/constants.js',
    '/src/levels/levels.js',
    '/src/styles/index.css',
    '/manifest.json'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            console.log('📦 SW: Caching core files');
            return cache.addAll(URGENT_FILES);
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
    // Network First Strategy for core files to ensure updates
    if (URGENT_FILES.includes(new URL(event.request.url).pathname) || event.request.mode === 'navigate') {
        event.respondWith(
            fetch(event.request)
                .then((response) => {
                    const responseClone = response.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseClone);
                    });
                    return response;
                })
                .catch(() => caches.match(event.request))
        );
        return;
    }

    // Default Cache First for other assets
    event.respondWith(
        caches.match(event.request).then((response) => {
            return response || fetch(event.request).then((networkResponse) => {
                const responseToCache = networkResponse.clone();
                caches.open(CACHE_NAME).then((cache) => {
                    cache.put(event.request, responseToCache);
                });
                return networkResponse;
            });
        })
    );
});
