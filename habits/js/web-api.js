'use strict';
/* Browser stand-in for the desktop app's preload bridge (window.api).
   The renderer only ever talks to window.api.{load,save,backup,export,import,openFolder},
   so everything else in this folder is the unchanged desktop code.
   Data lives in this app's own namespace (shared/store.js). The accent colour and the sound switch are shared
   with the rest of the site, so they are copied to Store.site on save and taken from it on load. */
(function () {
  if (window.api) return;                       // real bridge present (Electron or the tests): leave it alone
  const db = window.Store.app('habits'), site = window.Store.site;
  const HEX = /^#[0-9a-f]{6}$/i;
  /** Put the site-wide settings into the saved data, so the unchanged renderer picks them up. */
  function withSiteSettings(json) {
    const accent = site.get('accent'), sound = site.get('sound');
    if (!HEX.test(accent || '') && sound == null) return json;
    let o = null;
    try { o = JSON.parse(json || 'null'); } catch (e) { return json; }        // unreadable: let the renderer decide
    if (!o || typeof o !== 'object') o = { habits: [], log: {}, settings: {} };
    o.settings = o.settings && typeof o.settings === 'object' ? o.settings : {};
    if (HEX.test(accent || '')) o.settings.accent = accent.toLowerCase();
    if (sound != null) o.settings.sound = sound !== 'off';
    return JSON.stringify(o);
  }
  /** Copy the site-wide settings out of the saved data. Unchanged values don't fire storage events. */
  function shareSettings(json) {
    try {
      const st = JSON.parse(json).settings || {};
      if (typeof st.accent === 'string' && HEX.test(st.accent)) site.set('accent', st.accent.toLowerCase());
      if (typeof st.sound === 'boolean') site.set('sound', st.sound ? 'on' : 'off');
    } catch (e) {}
  }
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  window.api = {
    load: () => withSiteSettings(db.get('data')),
    save: json => { db.set('data', json); shareSettings(json); },
    // desktop keeps daily backup files; the web version keeps the last copy taken before an import
    backup: tag => { try { const cur = db.get('data'); if (cur) db.set('data.backup-' + tag, cur); } catch (e) {} },
    export: json => {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = 'habit-tracker-backup-' + today() + '.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      return Promise.resolve(true);
    },
    import: () => new Promise(resolve => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return resolve(null); f.text().then(resolve, () => resolve(null)); };
      inp.addEventListener('cancel', () => resolve(null));
      inp.click();
    }),
    openFolder: () => {}
  };
  // Roadmaps can flip the shared sound switch; follow it, so this page does not later save a stale value
  site.onChange('sound', v => {
    const on = v !== 'off';
    if (typeof state !== 'undefined' && state.settings && state.settings.sound !== on) { state.settings.sound = on; if (typeof renderTools === 'function') renderTools(); }
  });
  // there is no data folder in a browser
  document.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('of'); if (b) b.hidden = true; });
})();
