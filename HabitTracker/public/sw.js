// HabitFlow Service Worker — Offline Support & Push Notifications
const CACHE_NAME = 'habitflow-v1';
const ASSETS = ['/', '/index.html', '/styles.css', '/app.js', '/manifest.json'];

// Install — Cache assets
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

// Activate — Clean old caches
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch — Network first, fallback to cache
self.addEventListener('fetch', (e) => {
  if (e.request.url.includes('/api/')) {
    // API calls: network only
    e.respondWith(fetch(e.request));
  } else {
    // Static assets: network first, cache fallback
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
          return res;
        })
        .catch(() => caches.match(e.request))
    );
  }
});

// Push notification handler
self.addEventListener('push', (e) => {
  const data = e.data ? e.data.json() : { title: 'HabitFlow', body: 'Time to check your habits!' };
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="40" fill="%237B68EE"/><path d="M56 96l28 28 52-52" stroke="white" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
      badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="20" fill="%237B68EE"/></svg>',
      vibrate: [200, 100, 200],
      tag: 'habitflow-reminder',
    })
  );
});

// Notification click handler
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow('/'));
});
