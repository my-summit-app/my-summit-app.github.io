// Keeps the app working offline. Caches are named summitf-* so this never touches Twelve Stone Summit (same origin). Bump VERSION whenever you upload new app files.
const VERSION = 'summitf-0.1.0';
const SHELL = ['./', 'index.html', 'app.js', 'menus.js', 'recipes.js', 'version.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('summitf-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('version.json')) return; // helper, Open Food Facts, fonts: straight to the network
  // App files: network first (always checking GitHub for a newer copy) so updates show up; cache as the offline fallback.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
