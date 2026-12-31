'use strict';
/* Plans' rules: quarters, moving tasks, the review at the end of a quarter, rolling over into the next year, and files;
   then the real page in jsdom: planning, moving, reviewing, Undo. Run: npm test */
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const P = require('../plans/plan.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`);
const says = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
const FEB = '2027-02-10', APR = '2027-04-02', T = (d, i, title, q, more) => P.addTask(d, i, { title, q, ...more });

// ---- quarters
eq([P.now('2027-03-31'), P.now('2027-04-01'), P.now('2027-12-31')], [{ y: 2027, q: 1 }, { y: 2027, q: 2 }, { y: 2027, q: 4 }], 'which quarter a day is in');
eq([P.phase(2027, 1, APR), P.phase(2027, 2, APR), P.phase(2027, 3, APR), P.phase(2026, 4, FEB), P.phase(2028, 1, FEB)], ['past', 'now', 'next', 'past', 'next'], 'past, now, next');
eq(P.nextQuarter(2027, 1, FEB), { y: 2027, q: 2 }, 'the next quarter'); eq(P.nextQuarter(2027, 4, '2027-12-30'), { y: 2028, q: 1 }, 'after Q4 comes Q1');
eq(P.nextQuarter(2027, 1, '2027-08-01'), { y: 2027, q: 3 }, 'reviewed late: work goes to the current quarter, not one that is over');
eq(P.nextQuarter(2026, 4, '2027-02-01'), { y: 2027, q: 1 }, 'also across years'); eq(P.monthsOf(3), [7, 8, 9], 'months of a quarter');

// ---- loading
eq(P.load(null), P.empty(), 'nothing saved starts empty'); eq(P.load('{broken').plans, [], 'unreadable data starts empty');
{
  const d = P.load({ plans: [{ year: 2027, cap: 'x', initiatives: [{ id: 5, title: 'A', health: 'toString', tasks: [{ id: 5, title: 'same id' }, { title: '' }, null, { id: 9, title: 'x', q: 7, month: 3, status: 'zzz' }, { id: 10, title: 'y', q: 1, month: 5 }] }, { title: ' ' }] }, { year: 'no' }, { year: 2027 }] });
  eq([d.plans.length, d.plans[0].cap, d.plans[0].initiatives.length, d.plans[0].initiatives[0].health], [1, 0, 1, ''], 'junk is dropped');
  const t = P.tasksOf(d.plans[0]); eq(t.map((x) => [x.q, x.month, x.status]), [[0, 0, 'todo'], [0, 0, 'todo'], [1, 0, 'todo']], 'unknown quarters go to Later, a month outside the quarter is dropped');
  ok(new Set([5, ...t.map((x) => x.id)]).size === 4 && d.next > 10, 'every id is different'); eq(P.load(P.serialize(d)), d, 'saving and loading changes nothing');
}

// ---- planning and moving
let d = P.empty();
ok(says(() => P.addInitiative(d, 2027, { title: ' ' })) && !d.plans.length, 'an initiative needs a name');
const job = P.addInitiative(d, 2027, { title: 'New job', outcome: 'A signed offer', target: '10', now: '4', unit: 'interviews' }), fit = P.addInitiative(d, 2027, { title: 'Fit' }), plan = P.getPlan(d, 2027);
eq([job.target, P.reached(job), P.reached(fit), P.reached({ target: 5, now: 9 })], [10, 0.4, null, 1], 'how far the outcome is');
ok(says(() => P.addTask(d, job, { title: '' })), 'a task needs a name');
const a = T(d, job, 'Portfolio', 1, { month: 2 }), b = T(d, job, 'CV', 1), c = T(d, fit, 'Run 10k', 1), e = T(d, fit, 'Swim', 3);
ok(!P.setQuarter(plan, e, 4, FEB) && e.moves.length === 0, 'moving work that has not begun is planning, not a rollover');
ok(!P.setQuarter(plan, e, 1, FEB) && P.setQuarter(plan, e, 3, FEB) && e.moves.length === 1, 'pushing it out of the current quarter counts');
P.setMonth(a, 5); eq(a.month, 0, 'a month outside the quarter is refused'); P.setMonth(a, 3); P.setQuarter(plan, a, 2, FEB); eq(a.month, 0, 'moving clears the month'); P.setQuarter(plan, a, 1, FEB); eq(a.moves.length, 1, 'pulling it back is not another move'); a.moves = [];
P.setInitiative(d, c, job.id, b.id); eq(job.tasks.map((t) => t.title), ['Portfolio', 'Run 10k', 'CV'], 'moved to another initiative, before a task'); P.setInitiative(d, c, fit.id); eq(fit.tasks.map((t) => t.title), ['Swim', 'Run 10k'], 'and back, at the end');
P.setInitiative(d, c, 999); ok(P.find(d, c.id).initiative === fit, 'an unknown initiative changes nothing');
plan.cap = 2; eq(P.room(plan, 1), { n: 3, cap: 2, over: true }, 'too much for one quarter');
P.setStatus(b, 'done', FEB); eq([b.doneOn, P.progress(job.tasks)], [FEB, { done: 1, total: 2 }], 'done, with the date');
ok(!P.setQuarter(plan, b, 2, FEB) && b.moves.length === 0, 'moving finished work is not a rollover'); P.setQuarter(plan, b, 1, FEB);
P.shiftInitiative(plan, fit.id, -1); eq(plan.initiatives.map((i) => i.title), ['Fit', 'New job'], 'initiatives can change places'); P.shiftInitiative(plan, fit.id, -1); P.shiftInitiative(plan, fit.id, 1);

// ---- starting, and the review
P.start(plan, 1, FEB); const extra = T(d, job, 'Added later', 1), lost = T(d, job, 'x', 1); P.removeTask(d, lost.id);
eq(P.due(d, FEB), [], 'nothing to review while the quarter runs'); eq(P.due(d, APR), [{ year: 2027, q: 1, n: 3 }], 'over with unfinished work: due for review');
{
  const was = P.serialize(d), no = (ch) => says(() => P.review(d, 2027, 1, ch, '', APR));
  ok(/Portfolio/.test(no({})), 'every unfinished task needs a choice');
  ok(/what is left/.test(no({ [a.id]: { do: 'split', did: 'Two projects' }, [c.id]: { do: 'drop' }, [extra.id]: { do: 'next' } })) && P.serialize(d) === was, 'a split needs both halves, and a refused review changes nothing');
}
let r = P.review(d, 2027, 1, { [a.id]: { do: 'split', did: 'Two projects', rest: 'Third project', why: 'too big' }, [c.id]: { do: 'drop', why: 'Injured' }, [extra.id]: { do: 'next', why: 'No time' } }, 'Plan less', APR);
eq(P.tally(r), { planned: 3, added: 1, done: 1, split: 1, moved: 1, dropped: 1 }, 'planned against actual');
const third = P.tasksOf(plan).find((t) => t.title === 'Third project');
eq([a.title, a.status, a.q, third.q, third.moves.length, third.moves[0].why], ['Two projects', 'done', 1, 2, 1, 'too big'], 'split: the done part stays, the rest moves on');
eq([c.status, c.why, extra.q, extra.moves.length], ['dropped', 'Injured', 2, 1], 'dropped with its reason, moved with its count'); eq(P.due(d, APR), [], 'nothing left to review');
P.removeTask(d, extra.id); eq(P.tally(P.load(P.serialize(d)).plans[0].reviews[1]).moved, 1, 'the result stays as it was, whatever happens later');
{ const late = T(d, job, 'Forgotten', 1); r = P.review(d, 2027, 1, { [late.id]: { do: 'done' } }, '', APR); eq([r.note, P.tally(r).moved, P.tally(r).done, P.tally(r).split], ['Plan less', 1, 2, 1], 'a second review keeps the note and what had left already'); }
{
  const x = P.empty(), i = P.addInitiative(x, 2027, { title: 'I' }), p = x.plans[0], t1 = T(x, i, 'gone early', 1), t2 = T(x, i, 'deleted', 1), t3 = T(x, i, 'to later', 1);
  P.start(p, 1, FEB); P.setQuarter(p, t1, 3, FEB); P.removeTask(x, t2.id); P.setQuarter(p, t3, 0, FEB);
  eq(P.review(x, 2027, 1, {}, '', APR).lines.map((l) => [l.title, l.what, l.to.q]), [['gone early', 'moved', 3], ['deleted', 'removed', 0], ['to later', 'later', 0]], 'what was planned but left during the quarter is in the result');
}

// ---- into the next year
{
  const x = P.empty(), i = P.addInitiative(x, 2027, { title: 'Learn piano', outcome: 'Play a song', health: 'risk' }), t1 = T(x, i, 'Scales', 4), t2 = T(x, i, 'Song', 4, { month: 11 });
  P.review(x, 2027, 4, { [t1.id]: { do: 'next' }, [t2.id]: { do: 'next' } }, '', '2028-01-03');
  const p8 = P.getPlan(x, 2028); eq([p8.initiatives.length, p8.initiatives[0].outcome, p8.initiatives[0].health, p8.initiatives[0].tasks.map((t) => [t.title, t.q, t.month, t.moves.length])], [1, 'Play a song', '', [['Scales', 1, 0, 1], ['Song', 1, 0, 1]]], 'Q4 rolls into Q1 of the next year, with its initiative once');
  eq(i.tasks, [], 'and out of the old year'); eq(P.load(P.serialize(x)), x, 'it all survives saving');
}

// ---- files
{
  const file = JSON.stringify(P.backupFile(d)), x = P.empty(); T(x, P.addInitiative(x, 2026, { title: 'Mine' }), 'keep', 1);
  eq(P.addBackup(x, file), 2, 'a backup is added'); eq(x.plans.map((p) => p.year), [2026, 2027], 'next to what is there'); eq(P.tally(x.plans[1].reviews[1]), P.tally(plan.reviews[1]), 'with its reviews');
  const ids = x.plans.flatMap((p) => p.initiatives.flatMap((i) => [i.id, ...i.tasks.map((t) => t.id)])); ok(new Set(ids).size === ids.length, 'and new ids');
  ok(x.plans[1].started[1].tasks.some((s) => P.find(x, s.id) && P.find(x, s.id).task.title === 'CV'), 'the saved start still points at its tasks');
  P.addBackup(x, file); eq([x.plans.length, x.plans[1].initiatives.length], [2, 4], 'a year you have gets the initiatives next to yours');
  ok(/JSON/.test(says(() => P.addBackup(x, '{'))) && /not a Plans/.test(says(() => P.addBackup(x, '{"format":"waypoint-hunt","jobs":[]}'))), 'other files are refused');
}

// ---- the page, on a day in the second quarter of 2027
const root = path.join(__dirname, '..', 'plans');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (_, s) => '<script>' + fs.readFileSync(path.join(root, s), 'utf8').replace(/<\/script/g, '<\\/script') + '</script>');
const w = new JSDOM(html, { url: 'https://me.github.io/WaypointWeb/plans/', runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(x) {
  x.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
  const Real = x.Date; x.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(2027, 3, 2, 12); } };
  x.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  x.HTMLDialogElement.prototype.close = function () { this.open = false; x.setTimeout(() => this.dispatchEvent(new x.Event('close')), 0); };
} }).window;
(async () => {
const wait = () => new Promise((r) => setTimeout(r, 20));
const doc = w.document, q = (s) => doc.querySelector(s), all = (s) => [...doc.querySelectorAll(s)];
const submit = () => q('#dlg form').dispatchEvent(new w.Event('submit', { cancelable: true })), put = (n, v) => { const el = q(`#dlg [name=${n}]`); el.value = v; el.dispatchEvent(new w.Event('change')); };
const cell = (n) => q(`.cell[data-q="${n}"]`), task = (title, n) => { cell(n).querySelector('[data-new]').click(); put('title', title); submit(); };
ok(/Nothing planned for 2027/.test(q('#view').textContent) && q('#add').disabled, 'starts empty');
q('#addini').click(); submit(); ok(q('#dlg').open && q('#dlg .err').textContent, 'an initiative without a name is refused');
put('title', 'Get <b>fit</b>'); put('outcome', 'Run a half marathon'); put('now', 5); put('target', 20); put('unit', 'km'); submit();
ok(all('.ini').length === 1 && !q('.ini b') && /5 of 20 km/.test(q('.ini').textContent), 'the initiative is there, as plain text, with its number');
task('Run 5k', 1); task('Buy shoes', 1); task('Join a club', 1); task('Run 10k', 2);
ok(cell(1).querySelectorAll('.card').length === 3 && cell(2).querySelectorAll('.card').length === 1, 'tasks land in the quarter they were added to');
cell(1).querySelector('.tick').click(); ok(cell(1).querySelectorAll('.t-done').length === 1 && /1 of 3 done/.test(q('.qh[data-q="1"]').textContent), 'ticking a task');
ok(/Q1 2027 is over with 2 unfinished tasks/.test(q('.note').textContent), 'a quarter that is over asks for a review');
q('.note [data-review]').click(); submit(); ok(q('#dlg').open && /Choose what happens/.test(q('#dlg .err').textContent), 'the review wants a choice for every task');
const rv = all('#dlg .rv'); rv[0].querySelector('[data-do=split]').click(); rv[0].querySelector('[data-f=did]').value = 'Picked shoes'; rv[0].querySelector('[data-f=rest]').value = 'Order them'; rv[1].querySelector('[data-do=drop]').click(); rv[1].querySelector('[data-f=why]').value = 'Too far'; q('#dlg [data-f=now]').value = 8; put('note', 'Start smaller');
ok(/3 tasks|2 tasks/.test(q('#dlg [data-room]').textContent), 'it says how full the next quarter gets'); submit(); await wait();
ok(q('#dlg').open && /Start smaller/.test(q('#dlg').textContent) && /Order them/.test(q('#dlg').textContent) && /Too far/.test(q('#dlg').textContent), 'the result is shown'); q('#dlg [data-cancel]').click();
ok(/Order them/.test(cell(2).textContent) && /moved 1×/.test(cell(2).textContent) && !/Join a club/.test(q('.grid').textContent) && /8 of 20/.test(q('.ini').textContent), 'the rest moved on, the dropped one is hidden, the outcome is updated');
q('[data-dropped]').click(); ok(/Join a club/.test(cell(1).textContent), 'dropped tasks can be shown');
q('.qh[data-q="1"] [data-result]').click(); ok(/partly done/.test(q('#dlg').textContent), 'and the result can be opened again'); q('#dlg [data-cancel]').click();
const id = +cell(2).querySelector('.card').dataset.t; w.__plans.dropped(id, cell(0), 0); ok(/Run 10k/.test(cell(0).textContent) && /moved 1×/.test(cell(0).textContent), 'a card dropped on Later goes there');
q('#toast button').click(); ok(/Run 10k/.test(cell(2).textContent) && !/Run 10k/.test(cell(0).textContent), 'Undo');
q('[data-start]').click(); ok(w.__plans.data.plans[0].started[2] && !q('.note'), 'starting the quarter');
q('#views [data-v=quarter]').click(); ok(all('.col').length === 3 && q('[data-col=todo]').querySelectorAll('.card').length === 2, 'the board by status');
w.__plans.dropped(id, q('[data-col=doing]'), 0); ok(q('[data-col=doing]').querySelectorAll('.card').length === 1, 'a card dropped on Doing');
q('[data-by=month]').click(); ok(all('.col').length === 4, 'the board by month'); w.__plans.dropped(id, q('[data-col="5"]'), 0); ok(/Run 10k/.test(q('[data-col="5"]').textContent), 'a card dropped on a month');
q('[data-col="5"] .tname').click(); ok(q('#dlg [name=month]').value === '5' && q('#dlg [name=status]').value === 'doing', 'the task window knows both'); q('#dlg [data-del]').click(); ok(!/Run 10k/.test(q('#view').textContent), 'delete');
q('#next').click(); ok(/Nothing planned for 2028/.test(q('#view').textContent), 'another year is its own plan'); q('#prev').click();
eq(P.load(w.localStorage.getItem('waypoint/plans/plans')), JSON.parse(JSON.stringify(w.__plans.data)), 'everything is saved');
eq(Object.keys(w.localStorage).filter((k) => !k.startsWith('waypoint/plans/') && !k.startsWith('waypoint/site/')), [], 'only in its own namespace');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
})();
