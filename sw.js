'use strict';
/* Service worker: makes Waypoint installable (taskbar, Start menu, home screen) and lets it open offline.

   Network first: when online every request goes to the server as usual, so a new deploy shows up on the next
   load, and the reply is kept in a cache. When offline the cached copy is used. Each app's files are cached
   the first time that app is opened, so an app opened at least once works offline.

   It only handles files from this site. Saved data is in localStorage, which this never touches. */
const CACHE = 'waypoint-v1';
const START = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(START)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  // drop caches from older versions of this file
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('waypoint-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// on the first visit the page sends what it loaded before this worker was running (js/pwa.js)
self.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || d.type !== 'cache' || !Array.isArray(d.urls)) return;
  const own = d.urls.filter((u) => { try { return new URL(u, self.location).origin === self.location.origin; } catch (err) { return false; } });
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      Promise.all(own.slice(0, 500).map((u) => fetch(u).then((res) => (res.ok && res.type === 'basic' ? c.put(u, res) : null)).catch(() => {})))
    )
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return; // leave everything else alone
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        // the app opens at ./ (the tab is in the #hash, which never reaches here), and that is cached on install
        return (await caches.match(req, { ignoreSearch: true })) || Response.error();
      })
  );
});
