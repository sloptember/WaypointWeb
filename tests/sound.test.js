'use strict';
/* Shared sound module: one on/off switch for the whole site (Habits' own setting), and chimes that never ramp to <= 0. Run: npm test */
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
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'shared', 'sound.js'), 'utf8'), ctx);
const S = win.Sound, KEY = S.KEY;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

ok(KEY === 'habit-tracker-v1', 'uses the Habits storage key');
ok(S.enabled() === true, 'sound is on when Habits has no data');
S.play('done'); ok(stats.contexts === 1 && stats.osc > 0, 'a chime plays by default');

// turning it off with no Habits data creates an empty but valid Habits save (the Habits loader requires habits[] and log{})
S.setEnabled(false);
let saved = JSON.parse(store[KEY]);
ok(Array.isArray(saved.habits) && saved.habits.length === 0 && saved.log && typeof saved.log === 'object' && saved.settings.sound === false, 'mute creates a valid empty Habits save');
ok(S.enabled() === false, 'enabled() reads the switch back');
const before = stats.osc; S.play('done'); S.play('all'); ok(stats.osc === before, 'nothing plays while muted');

// existing Habits data is preserved when the switch changes
store[KEY] = JSON.stringify({ habits: [{ id: 'a', name: 'Gym', priority: 'main' }], log: { a: { '2026-12-01': 1 } }, settings: { sound: true, accent: '#ff8f84', chart: 'bar' } });
S.setEnabled(false);
saved = JSON.parse(store[KEY]);
ok(saved.habits.length === 1 && saved.habits[0].name === 'Gym' && saved.log.a['2026-12-01'] === 1, 'habits and log untouched');
ok(saved.settings.accent === '#ff8f84' && saved.settings.chart === 'bar' && saved.settings.sound === false, 'other settings untouched, sound switched off');
S.setEnabled(true); ok(JSON.parse(store[KEY]).settings.sound === true && S.enabled(), 'switching back on works');

// every chime kind plays and none ramps to zero (that throws in a real AudioContext)
for (const k of ['done', 'undo', 'add', 'all', 'level']) { const o = stats.osc; S.play(k); ok(stats.osc > o, `chime "${k}" plays`); }
S.play('nonsense'); ok(stats.badRamp === 0, 'no ramp ever targets a value <= 0');

// hostile / broken saved data never throws
for (const bad of ['{broken', 'null', '[]', '"x"', '{"settings":null}']) { store[KEY] = bad; let threw = false; try { S.enabled(); S.play('done'); S.setEnabled(true); } catch (e) { threw = true; } ok(!threw, `survives saved data ${bad}`); }
// no Web Audio: silently does nothing
const ctx2 = { window: {}, localStorage: ctx.localStorage, JSON, Math }; vm.createContext(ctx2);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'shared', 'sound.js'), 'utf8'), ctx2);
let threw2 = false; try { ctx2.window.Sound.play('done'); } catch (e) { threw2 = true; } ok(!threw2, 'no AudioContext: play() is a no-op');

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
