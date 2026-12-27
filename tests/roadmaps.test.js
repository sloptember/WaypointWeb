'use strict';
/* Roadmaps data-layer tests: images, labels, migration of older saves, file round-trips, and the scoring/graph rules
   that were already there. Runs core.js on its own with a fake window. Run: npm test */
const fs = require('fs'), path = require('path'), vm = require('vm');
const store = {};
const win = {};
const ctx = { window: win, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }, URL, Date, JSON, Math, Set, Map, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'shared', 'store.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'roadmaps', 'js', 'core.js'), 'utf8'), ctx);
const RM = win.RM;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`);

// ---- images: only http(s) links survive
eq(RM.cleanImage('https://example.com/a.png'), 'https://example.com/a.png', 'https link kept');
eq(RM.cleanImage('  http://x.io/p.jpg?w=1  '), 'http://x.io/p.jpg?w=1', 'trimmed http link kept');
eq(RM.cleanImage('javascript:alert(1)'), '', 'javascript: refused');
eq(RM.cleanImage('data:image/png;base64,AAAA'), '', 'data: refused');
eq(RM.cleanImage('file:///etc/passwd'), '', 'file: refused');
eq(RM.cleanImage('not a url'), '', 'junk refused');
eq(RM.cleanImage(42), '', 'non-string refused');
eq(RM.cleanImage('https://x.io/' + 'a'.repeat(2100)), '', 'absurdly long link refused');
eq(RM.cleanImage('local:0123456789abcdef01234567.png'), 'local:0123456789abcdef01234567.png', 'a picture the desktop app copied is kept');
eq(RM.cleanImage('local:../../secret.png'), '', 'a local name with path tricks is refused');
eq(RM.cleanImage('local:0123456789abcdef01234567.svg'), '', 'a local name with another extension is refused');

// ---- labels
eq(RM.cleanLabels(['red', 'Blue', 'red']), ['red', 'blue'], 'colour ids kept, case ignored, repeats removed');
eq(RM.cleanLabels('green, teal'), ['green', 'teal'], 'comma text from an older file is read too');
eq(RM.cleanLabels(['pink', 5, null, {}]), ['pink'], 'non-strings dropped');
eq(RM.cleanLabels(undefined), [], 'undefined -> empty');
eq(RM.cleanLabels(['Python']).length, 1, 'an old text label becomes one colour'); ok(RM.LABEL_COLORS.includes(RM.cleanLabels(['Python'])[0]), '...from the palette'); eq(RM.cleanLabels(['Python']), RM.cleanLabels(['python']), '...and the same word always gives the same colour');
eq(RM.cleanLabels(Array.from({ length: 40 }, (_, i) => 'l' + i)).length <= 8, true, 'never more than the eight colours'); eq(RM.LABEL_COLORS.length, 8, 'eight colours');
ok(RM.labelShade('Maths') === RM.labelShade('maths'), 'shade ignores case');
ok(RM.labelShade('maths') === RM.labelShade('maths'), 'shade is stable');
ok([...Array(40).keys()].every(i => { const s = RM.labelShade('label' + i); return s >= 0 && s < RM.LABEL_SHADES; }), 'shade is always in range');
ok(new Set([...Array(40).keys()].map(i => RM.labelShade('label' + i))).size > 1, 'shades actually vary');

// ---- new items carry the fields
const state = RM.newState();
const rm = RM.newRoadmap(state, 'ML', 'desc');
const node = RM.newNode(state, 'Algebra');
const check = RM.newTask(state, 'Read', 'check');
const pulse = RM.newTask(state, 'Study', 'pulse', 30, 80);
for (const o of [rm, node, check, pulse]) { eq(o.image, '', 'new item has empty image'); eq(o.labels, [], 'new item has no labels'); }

// ---- build a small roadmap and round-trip it through the file format
rm.image = 'https://example.com/ml.png'; rm.labels = ['pink'];
node.image = 'https://example.com/alg.png'; node.labels = ['green'];
check.image = 'local:0123456789abcdef01234567.png'; check.labels = ['blue', 'red'];
node.tasks.push(check, pulse);
const node2 = RM.newNode(state, 'Python'); node2.labels = ['green', 'purple'];
rm.nodes.push(node, node2); rm.edges.push([node.id, node2.id]);
state.roadmaps.push(rm);
eq(RM.allLabels(rm), ['red', 'green', 'blue', 'purple'], 'allLabels: colours used by nodes and tasks, once each, in palette order');

const file = RM.roadmapToFile(rm);
eq(file.nodes[0].image, node.image, 'export carries node image'); eq(file.nodes[0].labels, ['green'], 'export carries node labels');
eq(file.nodes[0].tasks[0].labels, ['blue', 'red'], 'export carries task labels'); eq(file.nodes[0].tasks[0].image, check.image, 'export carries task image');
ok(!('image' in file.nodes[1]) && !('labels' in file.nodes[0].tasks[1]), 'empty image/labels are left out of the file');
const back = RM.roadmapFromFile(RM.newState(), JSON.parse(JSON.stringify(file)));
eq(back.image, '', 'a roadmap itself has no image'); eq(back.labels, [], 'and no labels');
eq(back.nodes[0].labels, ['green'], 'round trip: node labels'); eq(back.nodes[0].tasks[0].image, check.image, 'round trip: task image');
eq(back.nodes[1].labels, ['green', 'purple'], 'round trip: second node labels');
const backup = RM.importAny(RM.newState(), JSON.stringify(RM.backupFile(state)));
eq(backup.length, 1, 'backup imports'); eq(backup[0].nodes[0].tasks[0].labels, ['blue', 'red'], 'backup keeps task labels');

// ---- hostile / old files
const hostile = JSON.parse(JSON.stringify(file));
hostile.image = 'javascript:alert(1)'; hostile.nodes[0].image = 'data:text/html,<script>1</script>'; hostile.nodes[0].labels = 'red,blue,red'; hostile.nodes[0].tasks[0].labels = [1, 'teal'];
const h = RM.roadmapFromFile(RM.newState(), hostile);
eq(h.image, '', 'imported javascript: image removed'); eq(h.nodes[0].image, '', 'imported data: image removed');
eq(h.nodes[0].labels, ['red', 'blue'], 'imported label text cleaned'); eq(h.nodes[0].tasks[0].labels, ['teal'], 'imported label array cleaned');
const desktop = { format: 'roadmap-app/1', title: 'Old', nodes: [{ key: 1, title: 'N', tasks: [{ title: 'T' }, { title: 'P', pulse: { window: 7, target: 50, days: ['2026-01-01'] } }] }], edges: [] };
const o = RM.roadmapFromFile(RM.newState(), desktop);
eq(o.labels, [], 'file without labels still imports'); eq(o.nodes[0].tasks[1].days, ['2026-01-01'], 'old pulse days kept'); eq(o.nodes[0].tasks[0].image, '', 'old task has an empty image');
let threw = false; try { RM.roadmapFromFile(RM.newState(), { ...desktop, edges: [[1, 9]] }); } catch (e) { threw = true; } ok(threw, 'bad link still rejected');

// ---- saved data from before this version is migrated on load
store[RM.STORE_KEY] = JSON.stringify({ format: 'roadmap-web/v1', nextId: 9, theme: 'light', roadmaps: [
  { id: 1, title: 'Old', description: '', color: '#7c5cff', createdAt: 1, updatedAt: 1, view: null, edges: [], nodes: [
    { id: 2, title: 'n', description: '', pos: null, tasks: [{ id: 3, title: 't', description: '', kind: 'check', done: false, doneAt: null, window: 30, target: 80, days: [] }] } ] },
  { id: 4, title: 'Hand edited', image: 'javascript:x', labels: 'p, q', nodes: [], edges: [] } ] });
const loaded = RM.load();
ok(loaded.state && !loaded.error, 'old save loads');
eq(loaded.state.roadmaps[0].labels, [], 'migrated roadmap has labels'); eq(loaded.state.roadmaps[0].nodes[0].tasks[0].image, '', 'migrated task has image');
eq(loaded.state.roadmaps[1].image, '', 'migrated save: bad image cleared'); eq(loaded.state.roadmaps[1].labels, [], 'a roadmap keeps no labels of its own');
store[RM.STORE_KEY] = JSON.stringify({ format: 'roadmap-web/v1', nextId: 9, roadmaps: [{ id: 1, title: 'R', nodes: [{ id: 2, title: 'n', labels: ['Maths', 'code', 'Maths'], tasks: [{ id: 3, title: 't', kind: 'check', labels: 'video, week 1' }] }], edges: [] }] });
const conv = RM.load().state.roadmaps[0].nodes[0];
ok(conv.labels.length === 2 && conv.labels.every((c) => RM.LABEL_COLORS.includes(c)), 'old text labels on a node become colours (same word, same colour)');
ok(conv.tasks[0].labels.length === 2 && conv.tasks[0].labels.every((c) => RM.LABEL_COLORS.includes(c)), 'and so do old task labels');
eq(RM.STORE_KEY, 'waypoint/roadmaps/data', "saved in its own namespace, not roadmap_web's key");
store[RM.STORE_KEY] = '{broken'; const bad = RM.load();
ok(bad.state === null && !!bad.error && Object.keys(store).some(k => k.startsWith('waypoint/roadmaps/data.unreadable-')), 'unreadable data is set aside, not overwritten');
RM.save(RM.newState()); ok(!('roadmaps-web/v1' in store), "saving never touches roadmap_web's key");

// ---- scoring and graph rules that were already here
const t = RM.newTask(RM.newState(), 'p', 'pulse', 10, 50); const today = '2026-12-06';
t.days = ['2026-12-06', '2026-12-05', '2026-12-04', '2026-12-03', '2026-12-02', '2026-11-20'];
eq(RM.daysDone(t, today), 5, 'pulse counts days inside the window'); ok(RM.onTrack(t, today), '5 of 10 days meets a 50% target');
t.days = ['2026-12-05']; eq(RM.pulseRange(t, today)[1], '2026-12-05', 'today only counts once marked');
// the day counts under the history grid
{
  const counts = (days, td) => RM.dayCounts({ days, window: 30 }, td);
  eq(counts([], '2026-12-26'), [['All time', 0], ['Last 90 days', 0], ['Last 30 days', 0], ['2025', 0], ['2026', 0]], 'nothing marked: all zero, last year before this year');
  const days = ['2024-05-01', '2025-01-01', '2025-12-31', '2026-01-01', '2026-09-27', '2026-09-28', '2026-11-26', '2026-11-27', '2026-12-26'];
  eq(counts(days, '2026-12-26').map(c => c[1]), [9, 4, 2, 2, 6], 'today marked: the last 30 days start on 27 Nov, the last 90 on 28 Sep');
  eq(counts(days.slice(0, -1), '2026-12-26').map(c => c[1]), [8, 4, 2, 2, 5], 'today not marked yet: the last days end yesterday');
  eq(counts(['2026-12-20', '2026-12-20', '2026-12-27'], '2026-12-26').map(c => c[1]), [1, 1, 1, 0, 1], 'a repeated day counts once and a future day not at all');
  eq(counts(['2025-12-31'], '2026-01-01'), [['All time', 1], ['Last 90 days', 1], ['Last 30 days', 1], ['2025', 1], ['2026', 0]], 'the years move on at New Year');
}
// the moving average chart
{
  const avg = (days, n, from, td = '2026-12-26') => RM.movingAverage({ days }, td, n, from);
  eq(avg([], 7, '2026-01-01'), [], 'nothing marked: no line');
  eq(avg(['2026-12-24', '2026-12-26'], 7, '2026-01-01').map(p => [p.day, p.done]), [['2026-12-24', 1], ['2026-12-25', 1], ['2026-12-26', 2]], 'starts at the first marked day and ends today once it is marked');
  eq(avg(['2026-12-24'], 7, '2026-01-01').map(p => p.day), ['2026-12-24', '2026-12-25'], 'ends yesterday while today is not marked');
  eq(avg(['2026-12-26'], 7, '2026-01-01', '2026-12-25'), [], 'a future day draws nothing');
  eq(avg(['2026-12-10', '2026-12-20'], 7, '2026-12-16').map(p => p.done), [1, 0, 0, 0, 1, 1, 1, 1, 1, 1], 'days before the chart starts still count, and drop out after 7 days');
  const td = '2026-12-26', days = []; for (let i = 0; i < 400; i++) if ((i * 7 + 3) % 10 > 2) days.push(RM.addDays(td, -i));
  const from = RM.addDays(td, -365);
  for (const n of RM.AVERAGES) {
    const line = avg(days, n, from);
    ok(line.length === 366 && line.every(p => p.done === days.filter(d => d <= p.day && d > RM.addDays(p.day, -n)).length && p.pct === p.done / n * 100), `${n}d: every point is the count over its own ${n} days`);
    for (const list of [days, days.filter(d => d !== td)]) eq(avg(list, n, from).pop().done, RM.daysDone({ days: list, window: n }, td), `${n}d: the last point is the score`);
  }
}
ok(RM.wouldCycle([[1, 2], [2, 3]], 3, 1), 'a loop is detected'); ok(!RM.wouldCycle([[1, 2]], 1, 3), 'a branch is allowed');
eq(RM.percent({ done: 0, total: 2, score: 1.999 }), 99, 'never rounds up to 100%');
ok(RM.NODE_H >= 100, 'nodes are tall enough for a thumbnail and labels');

// ---- expanded map nodes: what they show
{
  const td = '2026-12-07', n = RM.newNode(state, 'Peek');
  let pk = RM.peek(n, td); eq([pk.shown.length, pk.more, pk.left], [0, 0, 0], 'a node with no tasks peeks at nothing');
  for (let i = 0; i < 9; i++) n.tasks.push(RM.newTask(state, 'Task ' + i, i % 3 === 0 ? 'pulse' : 'check'));
  n.tasks[1].done = true; n.tasks[0].days = [td];
  pk = RM.peek(n, td);
  eq(pk.shown.map(t => t.title), ['Task 0', 'Task 1', 'Task 2', 'Task 3', 'Task 4', 'Task 5'], 'shows the first tasks in their own order');
  eq(pk.more, 3, 'counts the tasks that are not shown'); eq(pk.left, 7, 'counts what is still open today (ticked check and marked pulse are settled)');
  eq(RM.peek(n, td, 20).more, 0, 'nothing hidden when the cap is large');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
