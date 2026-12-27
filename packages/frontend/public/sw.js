// Service Worker für Installierbarkeit (PWA) und Offline-Ansicht.
//
// - Seiten, sessions.json und Kalender-Feeds: Netzwerk zuerst, Cache nur als
//   Fallback (offline). Daten sollen nie veraltet angezeigt werden, solange
//   das Netz verfügbar ist.
// - Gehashte Build-Assets (/assets/*): Cache zuerst, sie ändern sich nie.
// Neue Version = neuer CACHE-Name; alte Caches werden beim Aktivieren gelöscht.
const CACHE = 'motorsport-calendar-v2';
const SCOPE = self.registration.scope;

async function cachePages() {
  const response = await fetch(`${SCOPE}build-manifest.json`, { cache: 'reload' });
  if (!response.ok) throw new Error(`Build manifest: HTTP ${response.status}`);
  const chunks = Object.values(await response.json());
  const assets = chunks.flatMap((chunk) => [chunk.file, ...(chunk.css ?? []), ...(chunk.assets ?? [])])
    .filter((file) => file.startsWith('assets/'));
  const paths = new Set(['', 'index.html', 'programm.html', 'kalender.html', 'appearance.js', 'data/sessions.json', ...assets]);
  const cache = await caches.open(CACHE);
  await cache.addAll([...paths].map((path) => new Request(SCOPE + path, { cache: 'reload' })));
}

self.addEventListener('install', (event) => {
  event.waitUntil(cachePages().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('motorsport-calendar-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { cache: 'no-store' });
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;
  const path = new URL(request.url).pathname;
  if (path.includes('/assets/') || path.includes('/fonts/') || path.includes('/icons/')) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFirst(request));
  }
});
