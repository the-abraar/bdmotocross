// BMCA lap timer service worker (scope /timing/): the whole app is precached so it opens at a track with no signal.
const CACHE = 'bmca-timing-v1';
const SHELL = ['./', 'index.html', 'app.js', 'timing.js', 'timing.css', 'manifest.webmanifest', '../images/logo-transparent.png', '../images/favicon.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('bmca-timing-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())));

// Cache first, refreshed in the background (the next load gets the update): at a dirt track a slow network must never block the app.
// Google Fonts are cached on first use; without them the CSS falls back to Impact/system fonts.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const fonts = url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com');
  if (url.origin !== location.origin && !fonts) return;
  e.respondWith((async () => {
    // Only this worker's cache: a global caches.match() can return the site worker's older copy, which is never refreshed here.
    const cached = await (await caches.open(CACHE)).match(e.request, { ignoreSearch: !fonts });
    const fresh = fetch(e.request).then(async (res) => {
      if (res.ok || res.type === 'opaque') await (await caches.open(CACHE)).put(e.request, res.clone());
      return res;
    });
    if (cached) { e.waitUntil(fresh.catch(() => {})); return cached; }
    return fresh;
  })());
});
