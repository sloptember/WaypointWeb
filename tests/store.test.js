'use strict';
/* Each app's saved data is kept apart (shared/store.js), shared settings live in their own place, and the
   one-time move from the old keys copies without deleting. Also the Habits bridge (habits/js/web-api.js),
   which is where Habits meets the shared settings. Run: npm test */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

function page(initial = {}) {
  const store = { ...initial };
  const listeners = [];
  const localStorage = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
  };
  const win = { addEventListener: (t, fn) => { if (t === 'storage') listeners.push(fn); } };
  const document = { addEventListener() {}, createElement: () => ({}), getElementById: () => null, body: { appendChild() {} } };
  const ctx = vm.createContext({ window: win, localStorage, document, JSON, Date, Promise, URL, Blob: class {}, console });
  const run = f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
  run('shared/store.js');
  // another tab or frame changed a key
  const fire = (key, newValue) => { store[key] = newValue; listeners.forEach(fn => fn({ key, newValue })); };
  return { store, win, run, fire, ctx };
}

// ---- namespaces
{
  const { store, win } = page();
  const S = win.Store;
  const r = S.app('roadmaps'), hb = S.app('habits');
  r.set('data', 'R'); hb.set('data', 'H');
  ok(store['waypoint/roadmaps/data'] === 'R' && store['waypoint/habits/data'] === 'H', 'each app writes under its own prefix');
  ok(r.get('data') === 'R' && hb.get('data') === 'H', 'each app reads its own data back');
  ok(r.key('data') === 'waypoint/roadmaps/data', 'key() gives the full key');
  const peek = S.peek('habits');
  ok(peek.get('data') === 'H', 'peek reads another app by name');
  ok(typeof peek.set === 'undefined' && typeof peek.remove === 'undefined', 'peek is read-only');
  ok(Object.isFrozen(peek) && Object.isFrozen(S), 'store objects cannot be patched to add writes');
  for (const bad of ['', 'Habits', '../x', 'a/b', 'x y', null, 5]) {
    let threw = false; try { S.app(bad); } catch (e) { threw = true; }
    ok(threw, `refuses app name ${JSON.stringify(bad)}`);
  }
  r.remove('data'); ok(r.get('data') === null, 'remove works');
  ok(S.available() === true, 'storage reported available');
}

// ---- one-time copy from the old keys
{
  const habits = JSON.stringify({ habits: [], log: {}, settings: { accent: '#5fd39a', sound: false } });
  const roadmaps = JSON.stringify({ format: 'roadmap-web/v1', roadmaps: [] });
  const { store } = page({ 'habit-tracker-v1': habits, 'roadmaps-web/v1': roadmaps });
  ok(store['waypoint/habits/data'] === habits, 'Habits data copied into its namespace');
  ok(store['waypoint/roadmaps/data'] === roadmaps, 'Roadmaps data copied into its namespace');
  ok(store['habit-tracker-v1'] === habits && store['roadmaps-web/v1'] === roadmaps, 'old keys left alone (roadmap_web still uses its own)');
  ok(store['waypoint/site/accent'] === '#5fd39a' && store['waypoint/site/sound'] === 'off', 'shared settings taken from the old Habits settings');

  // later visits never copy again, even if the old key changes (roadmap_web kept being used)
  store['roadmaps-web/v1'] = 'changed by roadmap_web';
  store['waypoint/roadmaps/data'] = 'mine';
  const again = page(store);
  ok(again.store['waypoint/roadmaps/data'] === 'mine', 'copy happens once only');
}
{
  const { store } = page({ 'roadmaps-web/v1': 'old', 'waypoint/roadmaps/data': 'new' });
  ok(store['waypoint/roadmaps/data'] === 'new', 'never overwrites data already in a namespace');
}
{
  const { store } = page({ 'habit-tracker-v1': '{broken' });
  ok(store['waypoint/habits/data'] === '{broken', 'unreadable old data is still copied (the app sets it aside itself)');
}
{
  const { store } = page();
  ok(Object.keys(store).join() === 'waypoint/site/migrated', 'a fresh browser only gets the done-marker');
}

// ---- the Habits bridge
{
  const p = page({ 'waypoint/site/migrated': '1' });
  p.run('habits/js/web-api.js');
  const api = p.win.api;
  ok(api.load() === null, 'no data, no shared settings: nothing to load');
  p.store['waypoint/site/sound'] = 'off';
  const fresh = JSON.parse(api.load());
  ok(Array.isArray(fresh.habits) && fresh.settings.sound === false, 'muted from Roadmaps before Habits was ever used: Habits starts muted');

  const data = { habits: [{ id: 'a', name: 'Gym' }], log: {}, settings: { sound: true, accent: '#ff8f84', chart: 'bar' } };
  api.save(JSON.stringify(data));
  ok(JSON.parse(p.store['waypoint/habits/data']).habits[0].name === 'Gym', 'Habits saves into its own namespace');
  ok(p.store['waypoint/site/accent'] === '#ff8f84' && p.store['waypoint/site/sound'] === 'on', 'accent and sound shared on save');
  ok(!('habit-tracker-v1' in p.store), 'old key not written');

  p.store['waypoint/site/sound'] = 'off'; p.store['waypoint/site/accent'] = '#123456';
  const back = JSON.parse(api.load());
  ok(back.settings.sound === false && back.settings.accent === '#123456' && back.settings.chart === 'bar', 'load applies shared settings and keeps the rest');

  api.backup('import');
  ok(p.store['waypoint/habits/data.backup-import'] === p.store['waypoint/habits/data'], 'backup copy stays in the namespace');

  vm.runInContext('var state = { settings: { sound: true } }', p.ctx); // what the Habits renderer keeps
  p.fire('waypoint/site/sound', 'off');
  ok(vm.runInContext('state.settings.sound', p.ctx) === false, 'sound switched in Roadmaps reaches the open Habits page');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
