'use strict';
/* Browser stand-in for the desktop app's preload bridge (window.api).
   The renderer only ever talks to window.api.{load,save,backup,export,import,openFolder},
   so everything else in this folder is the unchanged desktop code.
   Data lives in localStorage under the same key the renderer already falls back to. */
(function () {
  if (window.api) return;                       // real bridge present (Electron or the tests): leave it alone
  const KEY = 'habit-tracker-v1';
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  window.api = {
    load: () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    save: json => { localStorage.setItem(KEY, json); },
    // desktop keeps daily backup files; the web version keeps the last copy taken before an import
    backup: tag => { try { const cur = localStorage.getItem(KEY); if (cur) localStorage.setItem(KEY + '.backup-' + tag, cur); } catch (e) {} },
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
  window.addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      const on = JSON.parse(e.newValue).settings.sound !== false;
      if (typeof state !== 'undefined' && state.settings && state.settings.sound !== on) { state.settings.sound = on; if (typeof renderTools === 'function') renderTools(); }
    } catch (err) {}
  });
  // there is no data folder in a browser
  document.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('of'); if (b) b.hidden = true; });
})();
