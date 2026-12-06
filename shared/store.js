'use strict';
/* Saved data for the mini apps, kept apart.

   Every page on <owner>.github.io shares one browser origin, so one localStorage, with every other site that owner
   publishes there (for example roadmap_web). The apps on this site therefore never use localStorage directly.
   Each one opens its own namespace by name:

     const db = Store.app('roadmaps');   // reads and writes only "waypoint/roadmaps/..."
     db.get('data'); db.set('data', json); db.onChange('data', fn);

   Settings that are meant to be shared by every app (the accent colour, the sound switch) live in their own
   namespace, Store.site, and not inside any one app's data.

   Using another app's data has to be asked for by name, and is read-only:

     Store.peek('habits').get('data')

   So a search for Store.app( and Store.peek( lists every place an app touches saved data. */
(function () {
  const ROOT = 'waypoint/';
  const NAME = /^[a-z][a-z0-9-]*$/;

  function backend() {
    try {
      return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch (e) {
      return null; // storage blocked (some private modes, sandboxed frames)
    }
  }

  function open(app, writable) {
    if (typeof app !== 'string' || !NAME.test(app)) throw new Error('Store: not a valid app name: ' + app);
    const prefix = ROOT + app + '/';
    const s = {
      app,
      /** The full localStorage key for one of this namespace's keys (for matching storage events). */
      key: (k) => prefix + k,
      get(k) {
        const ls = backend();
        try {
          return ls ? ls.getItem(prefix + k) : null;
        } catch (e) {
          return null;
        }
      },
      /** Calls fn(newValue) when another tab or frame changes this key. */
      onChange(k, fn) {
        if (typeof window === 'undefined' || !window.addEventListener) return;
        window.addEventListener('storage', (e) => {
          if (e.key === prefix + k) fn(e.newValue, e);
        });
      },
    };
    if (writable) {
      /** Throws if storage is full or blocked, so the caller can tell the user. */
      s.set = (k, v) => {
        const ls = backend();
        if (!ls) throw new Error('Storage is not available in this browser.');
        ls.setItem(prefix + k, String(v));
      };
      s.remove = (k) => {
        const ls = backend();
        if (ls) ls.removeItem(prefix + k);
      };
    }
    return Object.freeze(s);
  }

  const Store = Object.freeze({
    /** This app's own data, read and write. Only call it with the name of the app the page belongs to. */
    app: (name) => open(name, true),
    /** Another app's data, read-only. Every use of it is a deliberate dependency between apps. */
    peek: (name) => open(name, false),
    /** Settings shared by every app on the site. */
    site: open('site', true),
    /** False when the browser blocks storage for this page, so nothing can be saved. */
    available() {
      const ls = backend();
      try {
        return !!ls && (ls.getItem(ROOT + 'site/migrated'), true);
      } catch (e) {
        return false;
      }
    },
  });

  // ---------------------------------------------------------------- migration
  // Before namespaces, Habits saved under "habit-tracker-v1" and Roadmaps under "roadmaps-web/v1". The second
  // is also roadmap_web's own key on the same origin, so the two sites were editing the same data. Copy each
  // into its namespace once, and leave the old keys alone: they may belong to another site.
  const LEGACY = [
    ['habit-tracker-v1', 'habits'],
    ['roadmaps-web/v1', 'roadmaps'],
  ];
  (function migrate() {
    const ls = backend();
    if (!ls) return;
    try {
      if (Store.site.get('migrated')) return;
      for (const [old, app] of LEGACY) {
        const v = ls.getItem(old);
        if (v != null && ls.getItem(ROOT + app + '/data') == null) ls.setItem(ROOT + app + '/data', v);
      }
      // the shared settings used to live inside the Habits data
      const habits = JSON.parse(ls.getItem(ROOT + 'habits/data') || 'null');
      const st = habits && habits.settings;
      if (st && typeof st.accent === 'string' && Store.site.get('accent') == null) Store.site.set('accent', st.accent);
      if (st && st.sound === false && Store.site.get('sound') == null) Store.site.set('sound', 'off');
      Store.site.set('migrated', '1');
    } catch (e) {
      /* unreadable old data or full storage: try again next time */
    }
  })();

  window.Store = Store;
})();
