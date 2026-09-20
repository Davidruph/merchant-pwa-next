/* Only the generic offline page is cached. Private pages, API data and images
   always use the network and never enter the service-worker cache. */
const CACHE = 'kanti-offline-v1';
self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE).then(cache => cache.add('/offline.html'))); self.skipWaiting(); });
self.addEventListener('activate', event => { event.waitUntil(Promise.all([caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('kanti-offline-') && key !== CACHE).map(key => caches.delete(key)))),self.clients.claim()])); });
self.addEventListener('fetch', event => {
 if (event.request.method !== 'GET' || event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return;
 event.respondWith(fetch(event.request).catch(async () => (await caches.match('/offline.html')) || new Response('Kanti needs a connection. Please try again.',{status:503,headers:{'Content-Type':'text/plain'}})));
});
