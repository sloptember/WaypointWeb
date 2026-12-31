'use strict';
/* Plans' rules: a plan per year, its initiatives with the outcome they are for, and their tasks placed in quarters. No
   screen in here, so it is tested (tests/plans.test.js); plans.js shows it.

   The outcome of an initiative is what you want; its tasks are how you try to get there, and those may move.
     quarter    1 to 4, or 0 for "Later" (no date)
     month      1 to 12 inside the task's quarter, or 0
     status     'todo', 'doing', 'done' or 'dropped'
     moves      each time an unfinished task left a quarter that had begun. Moving tasks between quarters that are
                still ahead is just planning, and isn't counted.
   Nothing moves by itself: when a quarter is over, a review asks what to do with each unfinished task, and its result is
   kept as it was, whatever happens to the tasks later. */
(function () {
  const FORMAT = 'waypoint-plans';
  const STATUS = { todo: 'To do', doing: 'Doing', done: 'Done', dropped: 'Dropped' };
  const HEALTH = { '': 'Not set', on: 'On track', risk: 'At risk', off: 'Off track', hit: 'Reached' };
  const RESULT = { done: 'Done', split: 'Partly done', moved: 'Moved', later: 'Moved to Later', dropped: 'Dropped', removed: 'Deleted' };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const QS = [1, 2, 3, 4];
  const OFTEN = 2;   // moved this many times already: suggest splitting or dropping it

  // ------------------------------------------------------------------ dates (YYYY-MM-DD, local days)
  function isDate(d) {
    if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    const x = new Date(d + 'T00:00:00Z');
    return !isNaN(x) && x.toISOString().slice(0, 10) === d;
  }
  const isYear = (y) => Number.isInteger(y) && y >= 2000 && y <= 2199;
  const quarterOf = (month) => Math.ceil(month / 3);
  const now = (today) => ({ y: +today.slice(0, 4), q: quarterOf(+today.slice(5, 7)) });
  const monthsOf = (q) => (q ? [1, 2, 3].map((i) => (q - 1) * 3 + i) : []);
  /** 'past', 'now' or 'next'. */
  function phase(y, q, today) {
    const n = now(today), d = y * 4 + q - (n.y * 4 + n.q);
    return d < 0 ? 'past' : d ? 'next' : 'now';
  }
  /** Where unfinished work goes: the quarter after this one, or the current one when that is over too. */
  function nextQuarter(y, q, today) {
    const n = now(today), k = Math.max(y * 4 + q, n.y * 4 + n.q - 1);   // k + 1, counted from 0
    return { y: Math.floor(k / 4), q: (k % 4) + 1 };
  }

  // ------------------------------------------------------------------ cleaning and saving
  const empty = () => ({ next: 1, plans: [] });
  const text = (v, max) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').slice(0, max);
  const line = (v, max) => text(v, max * 2).replace(/\s+/g, ' ').trim().slice(0, max);
  const list = (v) => (Array.isArray(v) ? v : []);
  const obj = (v) => (v && typeof v === 'object' ? v : {});
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const num = (v) => { const n = v === '' || v == null ? NaN : Number(v); return Number.isFinite(n) && Math.abs(n) < 1e12 ? n : null; };
  const capOf = (v) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 99 ? n : 0; };
  const quarter = (v) => (QS.includes(v) ? v : 0);
  const monthIn = (m, q) => (monthsOf(q).includes(m) ? m : 0);
  const place = (v) => ({ y: isYear(obj(v).y) ? v.y : 0, q: quarter(obj(v).q) });

  function cleanTask(t, id) {
    const o = obj(t), title = line(o.title, 200);
    if (!title) return null;
    const q = quarter(o.q), status = has(STATUS, o.status) ? o.status : 'todo';
    const out = { id: id(o.id), title, notes: text(o.notes, 10000), q, month: monthIn(o.month, q), status };
    out.moves = list(o.moves).map((m) => ({ from: place(obj(m).from), to: place(obj(m).to), d: isDate(obj(m).d) ? m.d : '', why: line(obj(m).why, 300) })).slice(-50);
    if (status === 'done') out.doneOn = isDate(o.doneOn) ? o.doneOn : '';
    if (status === 'dropped') out.why = line(o.why, 300);
    return out;
  }
  function cleanInitiative(i, id) {
    const o = obj(i), title = line(o.title, 120);
    if (!title) return null;
    return {
      id: id(o.id), title, outcome: line(o.outcome, 300), target: num(o.target), now: num(o.now), unit: line(o.unit, 40),
      health: has(HEALTH, o.health) ? o.health : '', from: Number.isInteger(o.from) ? o.from : 0,
      tasks: list(o.tasks).map((t) => cleanTask(t, id)).filter(Boolean),
    };
  }
  /** `id(was)` gives an item its id, `same(was)` the id something was given earlier in this plan. */
  function cleanPlan(p, id, same) {
    const o = obj(p);
    if (!isYear(o.year)) return null;
    const out = { year: o.year, theme: line(o.theme, 200), cap: capOf(o.cap), initiatives: list(o.initiatives).map((i) => cleanInitiative(i, id)).filter(Boolean), started: {}, reviews: {} };
    for (const q of QS) {
      const s = obj(o.started)[q], r = obj(o.reviews)[q];
      if (s && isDate(s.d)) out.started[q] = { d: s.d, tasks: list(s.tasks).filter((t) => obj(t).title).map((t) => ({ id: same(t.id), title: line(t.title, 200) })) };
      if (r && isDate(r.d)) out.reviews[q] = {
        d: r.d, note: text(r.note, 4000),
        lines: list(r.lines).filter((l) => has(RESULT, obj(l).what)).map((l) => ({ id: same(l.id), title: line(l.title, 200), what: l.what, to: place(l.to), rest: line(l.rest, 200), why: line(l.why, 300), late: l.late === true })),
      };
    }
    return out;
  }
  /** Saved text -> data. Keeps ids, so what is open stays open when another tab saves. */
  function load(raw) {
    let o = null;
    try { o = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { o = null; }
    const data = empty(), used = new Set(), good = (n) => Number.isInteger(n) && n > 0;
    if (!o || typeof o !== 'object') return data;
    // new ids start above every id in the file
    let top = good(o.next) ? o.next : 1;
    for (const p of list(o.plans)) for (const i of list(obj(p).initiatives)) for (const x of [i, ...list(obj(i).tasks)]) if (good(obj(x).id)) top = Math.max(top, x.id + 1);
    data.next = top;
    const id = (was) => { const n = good(was) && !used.has(was) ? was : data.next++; used.add(n); return n; };
    for (const p of list(o.plans)) {
      const c = cleanPlan(p, id, (was) => (good(was) ? was : 0));
      if (c && !getPlan(data, c.year)) data.plans.push(c);
    }
    data.plans.sort((a, b) => a.year - b.year);
    return data;
  }
  const serialize = (data) => JSON.stringify(data);

  // ------------------------------------------------------------------ finding and adding
  const getPlan = (data, year) => data.plans.find((p) => p.year === year) || null;
  function makePlan(data, year) {
    if (!isYear(year)) throw new Error('Pick a year from 2000 to 2199.');
    let p = getPlan(data, year);
    if (!p) { p = cleanPlan({ year }); data.plans.push(p); data.plans.sort((a, b) => a.year - b.year); }
    return p;
  }
  const tasksOf = (plan) => (plan ? plan.initiatives.flatMap((i) => i.tasks) : []);
  const inQuarter = (plan, q) => tasksOf(plan).filter((t) => t.q === q);
  const open = (t) => t.status === 'todo' || t.status === 'doing';
  /** A task with where it is: { plan, initiative, task }, or null. */
  function find(data, id) {
    for (const plan of data.plans) for (const initiative of plan.initiatives) { const task = initiative.tasks.find((t) => t.id === id); if (task) return { plan, initiative, task }; }
    return null;
  }
  const newId = (data) => () => data.next++;
  function addInitiative(data, year, fields) {
    const i = cleanInitiative({ ...fields, tasks: [] }, newId(data));
    if (!i) throw new Error('Give the initiative a name.');
    makePlan(data, year).initiatives.push(i);
    return i;
  }
  function editInitiative(initiative, fields) {
    const c = cleanInitiative({ ...initiative, ...fields, tasks: [] }, () => initiative.id);
    if (!c) throw new Error('Give the initiative a name.');
    delete c.tasks; Object.assign(initiative, c);
  }
  function removeInitiative(plan, id) { plan.initiatives = plan.initiatives.filter((i) => i.id !== id); }
  /** Moves an initiative one place up (-1) or down (1). */
  function shiftInitiative(plan, id, by) {
    const a = plan.initiatives, i = a.findIndex((x) => x.id === id), j = i + by;
    if (i < 0 || j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
  }
  function addTask(data, initiative, fields) {
    const t = cleanTask({ ...fields, moves: [] }, newId(data));
    if (!t) throw new Error('Give the task a name.');
    initiative.tasks.push(t);
    return t;
  }
  function removeTask(data, id) { const f = find(data, id); if (f) f.initiative.tasks = f.initiative.tasks.filter((t) => t.id !== id); }

  // ------------------------------------------------------------------ changing tasks
  function setStatus(task, status, today, why) {
    if (!has(STATUS, status)) throw new Error('No such status.');
    if (status === task.status && status !== 'dropped') return;
    task.status = status; delete task.doneOn; delete task.why;
    if (status === 'done') task.doneOn = today;
    if (status === 'dropped') task.why = line(why, 300);
  }
  /** Puts a task in a quarter of its own year. Returns true when that counts as a move. */
  function setQuarter(plan, task, q, today, why) {
    if (q === task.q) return false;
    const counts = open(task) && task.q > 0 && phase(plan.year, task.q, today) !== 'next' && (q === 0 || q > task.q);
    if (counts) task.moves.push({ from: { y: plan.year, q: task.q }, to: { y: q ? plan.year : 0, q }, d: today, why: line(why, 300) });
    task.q = quarter(q); task.month = monthIn(task.month, task.q);
    return counts;
  }
  const setMonth = (task, m) => { task.month = monthIn(m, task.q); };
  /** Puts a task in an initiative of the same plan, before another task or at the end. */
  function setInitiative(data, task, initiativeId, beforeId) {
    const f = find(data, task.id), to = f && f.plan.initiatives.find((i) => i.id === initiativeId);
    if (!to || beforeId === task.id) return;
    f.initiative.tasks = f.initiative.tasks.filter((t) => t !== task);
    const at = to.tasks.findIndex((t) => t.id === beforeId);
    to.tasks.splice(at < 0 ? to.tasks.length : at, 0, task);
  }
  /** Rolls a task over to a quarter that may be in another year. That year gets the initiative too if it hasn't got it. */
  function rollTo(data, task, to, today, why) {
    const f = find(data, task.id);
    if (to.y === f.plan.year) return setQuarter(f.plan, task, to.q, today, why);
    const plan = makePlan(data, to.y), a = f.initiative;
    let i = plan.initiatives.find((x) => x.from === a.id) || plan.initiatives.find((x) => x.title.toLowerCase() === a.title.toLowerCase());
    if (!i) i = addInitiative(data, to.y, { ...a, health: '', from: a.id });
    a.tasks = a.tasks.filter((t) => t !== task); i.tasks.push(task);
    task.moves.push({ from: { y: f.plan.year, q: task.q }, to: { y: to.y, q: to.q }, d: today, why: line(why, 300) });
    task.q = to.q; task.month = 0;
    return true;
  }

  // ------------------------------------------------------------------ counting
  const progress = (tasks) => { const all = tasks.filter((t) => t.status !== 'dropped'); return { done: all.filter((t) => t.status === 'done').length, total: all.length }; };
  /** How far the outcome's number is, 0 to 1, or null without a number. */
  const reached = (i) => (i.target ? Math.min(1, Math.max(0, (i.now || 0) / i.target)) : null);
  /** Tasks in a quarter against the limit the plan sets (cap 0 = no limit). */
  function room(plan, q) { const n = progress(inQuarter(plan, q)).total; return { n, cap: plan ? plan.cap : 0, over: !!(plan && plan.cap && n > plan.cap) }; }
  /** Quarters that are over and still hold unfinished tasks, oldest first. */
  function due(data, today) {
    const out = [];
    for (const p of data.plans) for (const q of QS) { const n = inQuarter(p, q).filter(open).length; if (n && phase(p.year, q, today) === 'past') out.push({ year: p.year, q, n }); }
    return out;
  }

  // ------------------------------------------------------------------ starting and reviewing a quarter
  /** Keeps the quarter as planned now, so the review can tell what was added afterwards. */
  function start(plan, q, today) { plan.started[q] = { d: today, tasks: inQuarter(plan, q).filter((t) => t.status !== 'dropped').map((t) => ({ id: t.id, title: t.title })) }; }

  /** Ends a quarter. `choices` has one entry per unfinished task, by id: { do, why, did, rest }.
        done    it was finished              next    move it to the next quarter
        split   `did` is done, `rest` moves  later   no date
        drop    won't do it */
  function review(data, year, q, choices, note, today) {
    const plan = getPlan(data, year), to = nextQuarter(year, q, today), later = { y: 0, q: 0 };
    const mine = inQuarter(plan, q), planned = plan.started[q] ? plan.started[q].tasks : null, lines = [];
    for (const t of mine.filter(open)) {
      const c = obj(choices[t.id]);
      if (!['done', 'next', 'split', 'later', 'drop'].includes(c.do)) throw new Error(`Choose what happens to “${t.title}”.`);
      if (c.do === 'split' && (!line(c.did, 200) || !line(c.rest, 200))) throw new Error(`Say what got done and what is left of “${t.title}”.`);
    }
    for (const t of mine) {
      const l = { id: t.id, title: t.title, what: t.status, to: later, rest: '', why: '', late: !!planned && !planned.some((x) => x.id === t.id) };
      lines.push(l);
      if (!open(t)) { l.why = t.why || ''; continue; }
      const c = choices[t.id]; l.why = line(c.why, 300);
      if (c.do === 'done') { setStatus(t, 'done', today); l.what = 'done'; }
      if (c.do === 'drop') { setStatus(t, 'dropped', today, c.why); l.what = 'dropped'; }
      if (c.do === 'later') { setQuarter(plan, t, 0, today, c.why); l.what = 'later'; }
      if (c.do === 'next') { rollTo(data, t, to, today, c.why); l.what = 'moved'; l.to = to; }
      if (c.do === 'split') {
        const f = find(data, t.id), rest = addTask(data, f.initiative, { title: c.rest, notes: t.notes, q });
        rest.moves = t.moves.map((m) => ({ ...m })); t.moves = [];
        rollTo(data, rest, to, today, c.why);
        t.title = line(c.did, 200); setStatus(t, 'done', today);
        l.what = 'split'; l.to = to; l.rest = rest.title;
      }
    }
    // planned for this quarter, but no longer in it
    for (const x of planned || []) {
      if (mine.some((t) => t.id === x.id)) continue;
      const f = find(data, x.id);
      lines.push({ id: x.id, title: x.title, what: !f ? 'removed' : f.task.q ? 'moved' : 'later', to: f && f.task.q ? { y: f.plan.year, q: f.task.q } : later, rest: '', why: '', late: false });
    }
    // reviewed before: what left the quarter back then stays in the result
    const before = plan.reviews[q];
    if (before) {
      for (const l of before.lines) { const i = lines.findIndex((x) => x.id === l.id && x.what === 'done'); if (i >= 0 && l.what === 'split') lines[i] = l; }
      lines.unshift(...before.lines.filter((l) => !lines.some((x) => x.id === l.id)));
    }
    plan.reviews[q] = { d: today, note: text(note, 4000).trim() || (before ? before.note : ''), lines };
    return plan.reviews[q];
  }
  /** { planned, added, done, split, moved, dropped } of a reviewed quarter. */
  function tally(r) {
    const n = (f) => r.lines.filter(f).length;
    return { planned: n((l) => !l.late), added: n((l) => l.late), done: n((l) => l.what === 'done'), split: n((l) => l.what === 'split'), moved: n((l) => l.what === 'moved' || l.what === 'later'), dropped: n((l) => l.what === 'dropped' || l.what === 'removed') };
  }

  // ------------------------------------------------------------------ files
  const backupFile = (data) => ({ format: FORMAT, version: 1, plans: data.plans });
  /** Adds a backup to what is here. A year you already have keeps its own settings and reviews, and gets the backup's
      initiatives next to yours. Returns how many initiatives were added. */
  function addBackup(data, raw) {
    let o;
    try { o = JSON.parse(raw); } catch (e) { throw new Error('That file is not valid JSON.'); }
    if (!o || o.format !== FORMAT || !Array.isArray(o.plans)) throw new Error('That file is not a Plans backup.');
    const ids = new Map(), id = (was) => { const n = data.next++; if (was) ids.set(was, n); return n; };
    const plans = o.plans.map((p) => cleanPlan(p, id, (was) => ids.get(was) || 0)).filter(Boolean);
    let added = 0;
    for (const p of plans) {
      for (const i of p.initiatives) i.from = ids.get(i.from) || 0;
      added += p.initiatives.length;
      const mine = getPlan(data, p.year);
      if (mine) mine.initiatives.push(...p.initiatives); else data.plans.push(p);
    }
    data.plans.sort((a, b) => a.year - b.year);
    return added;
  }

  const api = {
    FORMAT, STATUS, HEALTH, RESULT, MONTHS, QS, OFTEN, isDate, isYear, now, quarterOf, monthsOf, phase, nextQuarter,
    empty, load, serialize, capOf, num, getPlan, makePlan, tasksOf, inQuarter, open, find,
    addInitiative, editInitiative, removeInitiative, shiftInitiative, addTask, removeTask, setStatus, setQuarter, setMonth, setInitiative, rollTo,
    progress, reached, room, due, start, review, tally, backupFile, addBackup,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.PlanRules = api;
})();
