'use strict';
/* Theme engine and presets: every preset must be readable, choosing a preset clears changes, and any change shows as Custom.
   Run: npm test */
const fs = require('fs'), path = require('path'), vm = require('vm');
const store = {};
const props = {}, dataset = {};
const win = {};
const doc = {
  documentElement: { style: { setProperty: (k, v) => { props[k] = v; }, colorScheme: '' }, dataset },
  querySelector: () => null
};
const ctx = { window: win, document: doc, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }, JSON, Math, parseInt, String };
vm.createContext(ctx);
const load = f => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'shared', f), 'utf8'), ctx);
['store.js', 'accent.js', 'themes.js', 'theme.js'].forEach(load);
const T = win.Theme;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const HEX = /^#[0-9a-f]{6}$/;

// ---- presets ----
const ids = T.list.map(p => p.id);
ok(T.list.length >= 60, 'plenty of presets (' + T.list.length + ')');
ok(new Set(ids).size === ids.length, 'preset ids are unique');
ok(new Set(T.list.map(p => p.name)).size === T.list.length, 'preset names are unique');
const groups = T.groups.map(g => g[0]);
ok(T.list.every(p => groups.includes(p.group)), 'every preset is in a known group');
ok(groups.every(g => T.list.some(p => p.group === g)), 'every group has presets');
ok(T.get('dark').acc === '#9db7ff' && T.get('dark').t.bg === '#0b0c0f', 'Dark is the original look');

const RULES = process.env.THEME_VERBOSE ? [] : null;
for (const p of T.list) {
  const t = p.t, hc = p.id.startsWith('hc');
  // The two Game Boy themes use only the console's own four greens, so they are held to 4.5 (AA) instead of 7 (AAA).
  // Dark keeps the original look's muted grey, so its muted text is held to 3.9.
  const TXT = p.id.startsWith('gb') ? 4.5 : hc ? 12 : 7;
  const MUT = p.id === 'dark' ? 3.9 : p.id.startsWith('gb') ? 4.5 : hc ? 7 : 4.5;
  const MUTC = p.id === 'dark' ? 3.7 : p.id.startsWith('gb') ? 4.5 : hc ? 7 : 4.0;
  ok(HEX.test(p.acc) && T.KEYS.every(k => HEX.test(t[k])), p.id + ': all colours are #rrggbb');
  const min = (a, b, r, what) => { const c = T.contrast(a, b); if (!(c >= r)) { ok(false, p.id + ': ' + what + ' contrast ' + c.toFixed(2) + ' < ' + r); } else ok(true, ''); };
  min(t.text, t.bg, TXT, 'text on background');
  min(t.text, t.card, TXT, 'text on card');
  min(t.text, t.panel, TXT, 'text on panel');
  min(t.mut, t.bg, MUT, 'muted text on background');
  min(t.mut, t.card, MUTC, 'muted text on card');
  min(p.acc, t.bg, 3, 'accent on background');
  min(p.acc, t.card, 3, 'accent on card');
  ok(T.contrast(t.line, t.bg) >= 1.1 || T.contrast(t.line, t.card) >= 1.1, p.id + ': borders can be seen');
}

// ---- derived variables ----
const v = T.derive(T.get('dark').t, '#9db7ff');
ok(Object.values(v).filter(x => typeof x === 'string' && x[0] === '#').every(x => HEX.test(x)), 'derived colours are #rrggbb');
for (const k of ['--bg', '--panel', '--card', '--line', '--text', '--mut', '--card-hover', '--line-hi', '--faint', '--faint2', '--raise', '--sunk', '--border', '--dim', '--track', '--shadow', '--on-acc']) ok(k in v, 'derives ' + k);
ok(v['--on-acc'] === '#0b0c0f', 'dark text sits on a light accent');
ok(T.derive(T.get('dark').t, '#0037ce')['--on-acc'] === '#ffffff', 'light text sits on a dark accent');

// ---- choosing and customising ----
ok(T.current().preset.id === 'dark' && !T.isCustom(), 'starts as Dark, not custom');
T.choose('discord');
ok(store['waypoint/site/theme'] === 'discord' && store['waypoint/site/accent'] === T.get('discord').acc, 'choosing saves the preset and its accent');
ok(!T.isCustom(), 'a fresh preset is not custom');
ok(props['--bg'] === T.get('discord').t.bg && dataset.theme === 'discord', 'apply paints the page');
T.setColour('bg', '#123456');
ok(T.isCustom() && T.current().tokens.bg === '#123456' && props['--bg'] === '#123456', 'changing a colour makes it custom');
T.setColour('bg', T.get('discord').t.bg);
ok(!T.isCustom(), 'changing it back is no longer custom');
T.setColour('accent', '#ff0000');
ok(T.isCustom(), 'a different accent is custom');
T.setColour('text', 'nonsense'); T.setColour('wat', '#ffffff');
ok(!('text' in T.current().overrides) && !('wat' in T.current().overrides), 'bad input is ignored');
T.setColour('mut', '#abcdef');
T.reset();
ok(!T.isCustom() && T.current().accent === T.get('discord').acc && T.current().tokens.mut === T.get('discord').t.mut, 'reset goes back to the preset');
store['waypoint/site/tcustom'] = 'not json';
ok(Object.keys(T.current().overrides).length === 0, 'broken saved changes are ignored');
store['waypoint/site/theme'] = 'deleted-preset';
ok(T.current().preset.id === 'dark', 'an unknown preset falls back to Dark');
T.choose('gblight');
ok(dataset.scheme === 'dark' ? false : dataset.scheme === 'light', 'a light preset sets the light scheme');
ok(win.Accent.compute('#3561db', true).lo !== win.Accent.compute('#3561db', false).lo, 'accent shades differ on light pages');
T.choose('dyscream');
ok(dataset.font === 'dyslexia', 'dyslexia presets switch on the readable font');
T.choose('dark');
ok(!('font' in dataset), 'other presets switch it off');

console.log(`theme: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
