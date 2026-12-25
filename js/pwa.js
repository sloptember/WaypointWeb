'use strict';
/* Install as an app (PWA). Registers sw.js, and shows the header's Install button only while the browser
   says Waypoint can be installed. Browsers also offer it themselves (Chrome/Edge: the icon in the address bar). */
(function () {
  // only on the web: the Windows app serves the pages from app://, and file:// can't run a service worker
  const web = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (web && 'serviceWorker' in navigator) {
    const firstVisit = !navigator.serviceWorker.controller;
    addEventListener('load', () => {
      navigator.serviceWorker
        .register('sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => { if (firstVisit && reg.active) reg.active.postMessage({ type: 'cache', urls: loadedFiles() }); })
        .catch(() => {});
    });
  }

  /** Files this page and its open apps have already loaded. On the first visit they came before the service worker
      was running, so it never saw them; it is handed the list to keep a copy, or the first offline start would fail. */
  function loadedFiles() {
    const urls = new Set();
    const add = (w) => {
      try {
        urls.add(w.location.href.split('#')[0]);
        for (const e of w.performance.getEntriesByType('resource')) urls.add(e.name);
      } catch (e) { /* a frame that is not ours */ }
    };
    add(window);
    for (const f of document.querySelectorAll('iframe')) if (f.contentWindow) add(f.contentWindow);
    return [...urls].filter((u) => { try { return new URL(u).origin === location.origin; } catch (e) { return false; } });
  }

  const btn = document.getElementById('installBtn');
  let prompt = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();          // no mini-infobar; the button asks instead
    prompt = e;
    if (btn) btn.hidden = false;
  });
  addEventListener('appinstalled', () => {
    prompt = null;
    if (btn) btn.hidden = true;
  });
  if (btn) {
    btn.addEventListener('click', async () => {
      if (!prompt) return;
      const p = prompt;
      prompt = null;
      btn.hidden = true;
      // a prompt can be shown once; if it is dismissed the browser fires beforeinstallprompt again later
      try { await p.prompt(); } catch (e) {}
    });
  }
})();
