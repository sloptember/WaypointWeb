'use strict';
/* Shared sound module: one on/off switch for the whole site (Store.site 'sound'), and chimes that never ramp to <= 0. Run: npm test */
const fs = require('fs'), path = require('path'), vm = require('vm');
const store = {};
const stats = { contexts: 0, osc: 0, badRamp: 0 };
class Param { setValueAtTime() {} exponentialRampToValueAtTime(v) { if (!(v > 0)) stats.badRamp++; } }
class Node { connect() {} }
class AC {
  constructor() { stats.contexts++; this.currentTime = 0; this.state = 'running'; this.destination = {}; }
  createGain() { const g = new Node(); g.gain = new Param(); return g; }
  createBiquadFilter() { const f = new Node(); f.frequency = { value: 0 }; return f; }
  createOscillator() { stats.osc++; const o = new Node(); o.frequency = { value: 0 }; o.start = () => {}; o.stop = () => {}; return o; }
  resume() {}
}
const win = { AudioContext: AC };
const ctx = { window: win, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }, JSON, Math };
const load = (c, f) => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'shared', f), 'utf8'), c);
vm.createContext(ctx);
load(ctx, 'store.js');
load(ctx, 'sound.js');
const S = win.Sound, KEY = S.KEY;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

ok(KEY === 'waypoint/site/sound', "uses the shared site setting, not any app's data");
ok(S.enabled() === true, 'sound is on by default');
S.play('done'); ok(stats.contexts === 1 && stats.osc > 0, 'a chime plays by default');

S.setEnabled(false);
ok(store[KEY] === 'off' && S.enabled() === false, 'mute is saved and read back');
const before = stats.osc; S.play('done'); S.play('all'); ok(stats.osc === before, 'nothing plays while muted');

// it never writes into an app's data
const habits = JSON.stringify({ habits: [{ id: 'a', name: 'Gym', priority: 'main' }], log: {}, settings: { sound: true } });
store['waypoint/habits/data'] = habits; store['habit-tracker-v1'] = habits;
S.setEnabled(true); S.setEnabled(false);
ok(store['waypoint/habits/data'] === habits && store['habit-tracker-v1'] === habits, 'Habits data untouched');
S.setEnabled(true); ok(store[KEY] === 'on' && S.enabled(), 'switching back on works');

// every chime kind plays and none ramps to zero (that throws in a real AudioContext)
for (const k of ['done', 'undo', 'add', 'all', 'level']) { const o = stats.osc; S.play(k); ok(stats.osc > o, `chime "${k}" plays`); }
S.play('nonsense'); ok(stats.badRamp === 0, 'no ramp ever targets a value <= 0');

// odd saved values never throw; anything but 'off' means on
for (const bad of ['{broken', 'null', '', 'OFF']) { store[KEY] = bad; let threw = false; try { S.play('done'); S.setEnabled(true); } catch (e) { threw = true; } ok(!threw, `survives saved value ${JSON.stringify(bad)}`); }
// no Web Audio: silently does nothing
const ctx2 = { window: {}, localStorage: ctx.localStorage, JSON, Math }; vm.createContext(ctx2);
load(ctx2, 'store.js'); load(ctx2, 'sound.js');
let threw2 = false; try { ctx2.window.Sound.play('done'); } catch (e) { threw2 = true; } ok(!threw2, 'no AudioContext: play() is a no-op');

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
