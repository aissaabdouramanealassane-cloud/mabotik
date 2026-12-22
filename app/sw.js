// Garde l'application sur l'appareil pour l'ouvrir même sans réseau. Les données ne passent JAMAIS par ici.
const VERSION = 'mabotik-0fab349b4a', FICHIERS = ["./","style.css","manifest.webmanifest","js/actions.js","js/app.js","js/beta.js","js/calculs.js","js/config.js","js/firebase.js","js/format.js","js/nuage.js","js/synchro.js","js/ui.js","js/vues.js","img/icone-192.png","img/icone-512.png","img/icone-apple-180.png","img/icone-maskable-512.png","img/logo-clair.png","img/logo-sombre.png","polices/dmserif.woff2","polices/manrope.woff2"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('mabotik-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
