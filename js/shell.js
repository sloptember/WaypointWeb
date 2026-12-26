'use strict';
/* Tab switching, and the Apps page. A section's frame is loaded the first time it is shown and then kept alive, so
   switching back is instant and nothing is lost. The chosen tab lives in the URL hash.

   The Apps page (#apps) lists every app with a switch. An app that is switched off leaves the header and the phone's
   bottom bar and nothing else: its data stays, its address keeps working, and it can still be opened from the page
   (its tab is there while it is open). The ones switched off are saved in Store.site under 'apps-off', so an app that
   is added later starts switched on. */
(function () {
  // the sections are whatever tab buttons the page has (the desktop app adds one more), so nothing here names them
  const TABS = [...document.querySelectorAll('.tabs [data-tab]')].map(b => b.dataset.tab);
  // in the Windows app the pages are served from app://, and the data lives on the computer, not in a browser
  const hint = document.querySelector('.hint');
  if (hint && location.protocol === 'app:') hint.textContent = 'Saved on this computer · back up from each section';
  const tabs = {};
  for (const id of TABS) tabs[id] = { btn: document.getElementById('tab-' + id), frame: document.getElementById('view-' + id), bb: document.querySelector('.bottombar [data-tab="' + id + '"]') };
  const page = document.getElementById('view-apps'), list = document.getElementById('appList'), opens = [...document.querySelectorAll('[data-apps]')];
  const db = window.Store.site, KEY = 'apps-off';
  let current = null, off = readOff(db.get(KEY));

  function readOff(raw) {
    try { const a = JSON.parse(raw || '[]'); return new Set(Array.isArray(a) ? a.filter(id => typeof id === 'string') : []); } catch (e) { return new Set(); }
  }
  const nameOf = id => tabs[id].btn.textContent.trim();
  /** Where the site opens: the first app that is switched on, or the Apps page when none is. */
  const home = () => TABS.find(id => !off.has(id)) || 'apps';
  /** The tabs on screen: the apps that are on, plus the one that is open. */
  const shown = () => TABS.filter(id => !off.has(id) || id === current);

  function paint() {
    const vis = shown();
    for (const [k, t] of Object.entries(tabs)) {
      const on = k === current;
      t.btn.hidden = !vis.includes(k);
      t.btn.setAttribute('aria-selected', String(on));
      t.btn.tabIndex = on || (current === 'apps' && k === vis[0]) ? 0 : -1;
      if (t.bb) { t.bb.hidden = t.btn.hidden; t.bb.setAttribute('aria-current', on ? 'page' : 'false'); }
    }
    for (const b of opens) b.setAttribute('aria-current', current === 'apps' ? 'page' : 'false');
    for (const li of list.children) {
      const on = !off.has(li.dataset.app), sw = li.querySelector('[role="switch"]');
      li.classList.toggle('off', !on); sw.setAttribute('aria-checked', String(on));
    }
    const n = TABS.filter(id => !off.has(id)).length;
    document.getElementById('appCount').textContent = `${n} of ${TABS.length} in your menu`;
  }

  function show(id) {
    if (id !== 'apps' && !tabs[id]) id = home();
    const was = current;
    current = id;
    page.hidden = id !== 'apps';
    for (const [k, t] of Object.entries(tabs)) {
      t.frame.hidden = k !== id;
      if (k === id && !t.frame.getAttribute('src')) t.frame.src = t.frame.dataset.src;
    }
    paint();
    if (id === 'apps') { document.title = 'Apps · Waypoint'; return; }
    if (was !== id) {
      // charts are drawn from their real size, so tell the section it has just become visible
      const w = tabs[id].frame.contentWindow;
      if (w) requestAnimationFrame(() => w.dispatchEvent(new Event('resize')));
    }
    const at = tabs[id].bb;
    if (at && at.scrollIntoView) at.scrollIntoView({ block: 'nearest', inline: 'nearest' });   // the bottom bar scrolls on narrow phones
    document.title = nameOf(id) + ' · Waypoint';
  }

  const fromHash = () => location.hash.replace('#', '');
  const go = id => { if (fromHash() !== id) location.hash = id; else show(id); };
  for (const id of TABS) {
    tabs[id].btn.addEventListener('click', () => go(id));
    if (tabs[id].bb) tabs[id].bb.addEventListener('click', () => go(id));   // the phone's bottom bar
  }
  for (const b of opens) b.addEventListener('click', () => go('apps'));
  document.querySelector('.brand').addEventListener('click', e => { e.preventDefault(); go(home()); });
  window.addEventListener('hashchange', () => show(fromHash()));
  document.querySelector('.tabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const vis = shown(), i = vis.indexOf(document.activeElement && document.activeElement.dataset.tab);
    if (i < 0) return;
    const next = vis[(i + (e.key === 'ArrowRight' ? 1 : vis.length - 1)) % vis.length];
    location.hash = next; tabs[next].btn.hidden = false; tabs[next].btn.focus();
  });

  // ---------------------------------------------------------------- the Apps page
  for (const id of TABS) {
    const li = document.createElement('li'), name = nameOf(id), icon = tabs[id].bb && tabs[id].bb.querySelector('svg');
    li.dataset.app = id;
    li.innerHTML = '<button type="button" class="appopen"><span class="appicon"></span><span class="apptext"><b></b><small></small></span></button><button type="button" role="switch" class="switch"><i></i></button>';
    if (icon) li.querySelector('.appicon').append(icon.cloneNode(true)); else li.querySelector('.appicon').textContent = name.slice(0, 1);
    li.querySelector('b').textContent = name;
    li.querySelector('small').textContent = tabs[id].btn.dataset.about || '';
    li.querySelector('.appopen').addEventListener('click', () => go(id));
    const sw = li.querySelector('.switch');
    sw.setAttribute('aria-label', 'Show ' + name + ' in the menu');
    sw.addEventListener('click', () => {
      const next = new Set(off);
      if (next.has(id)) next.delete(id); else next.add(id);
      const err = document.getElementById('appErr');
      try { db.set(KEY, JSON.stringify([...next])); err.hidden = true; } catch (e) { err.hidden = false; return; }
      off = next; paint();
    });
    list.append(li);
  }
  db.onChange(KEY, v => { off = readOff(v); paint(); });   // switched in another tab
  // Install is a header button that phones don't have room for, so it is offered here as well, at the same moments
  const install = document.getElementById('installBtn'), install2 = document.getElementById('appInstall');
  const same = () => { install2.hidden = install.hidden; };
  install2.addEventListener('click', () => install.click());
  if (window.MutationObserver) new MutationObserver(same).observe(install, { attributes: true, attributeFilter: ['hidden'] });
  same();

  window.Theme.watch();           // follow the theme and accent, whichever page changes them
  show(fromHash());
})();
