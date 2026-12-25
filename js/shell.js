'use strict';
/* Tab switching. A section's frame is loaded the first time it is shown and then kept alive, so
   switching back is instant and nothing is lost. The chosen tab lives in the URL hash. */
(function () {
  // the sections are whatever tab buttons the page has (the desktop app adds one more), so nothing here names them
  const TABS = [...document.querySelectorAll('.tabs [data-tab]')].map(b => b.dataset.tab);
  // in the Windows app the pages are served from app://, and the data lives on the computer, not in a browser
  const hint = document.querySelector('.hint');
  if (hint && location.protocol === 'app:') hint.textContent = 'Saved on this computer · back up from each section';
  const tabs = {};
  for (const id of TABS) tabs[id] = { btn: document.getElementById('tab-' + id), frame: document.getElementById('view-' + id), bb: document.querySelector('.bottombar [data-tab="' + id + '"]') };
  let current = null;

  function show(id) {
    if (!tabs[id]) id = 'habits';
    for (const [k, t] of Object.entries(tabs)) {
      const on = k === id;
      t.btn.setAttribute('aria-selected', String(on));
      t.btn.tabIndex = on ? 0 : -1;
      if (t.bb) t.bb.setAttribute('aria-current', on ? 'page' : 'false');
      t.frame.hidden = !on;
      if (on && !t.frame.getAttribute('src')) t.frame.src = t.frame.dataset.src;
    }
    if (current !== id) {
      current = id;
      // charts are drawn from their real size, so tell the section it has just become visible
      const w = tabs[id].frame.contentWindow;
      if (w) requestAnimationFrame(() => w.dispatchEvent(new Event('resize')));
    }
    if (tabs[id].bb && tabs[id].bb.scrollIntoView) tabs[id].bb.scrollIntoView({ block: 'nearest', inline: 'nearest' });   // the bottom bar scrolls on narrow phones
    document.title = tabs[id].btn.textContent.trim() + ' · Waypoint';
  }

  const fromHash = () => location.hash.replace('#', '');
  for (const id of TABS) {
    const go = () => { if (fromHash() !== id) location.hash = id; else show(id); };
    tabs[id].btn.addEventListener('click', go);
    if (tabs[id].bb) tabs[id].bb.addEventListener('click', go);   // the phone's bottom bar
  }
  window.addEventListener('hashchange', () => show(fromHash()));
  document.querySelector('.tabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const i = TABS.indexOf(current), next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    location.hash = next; tabs[next].btn.focus();
  });

  window.Theme.watch();           // follow the theme and accent, whichever page changes them
  show(fromHash());
})();
