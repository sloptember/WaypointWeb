'use strict';
/* Plans' screen: the year (initiatives down, quarters across), one quarter as a board, and the review of a quarter. The
   rules are in plan.js (and tested); this file shows them and asks for input. Saved under Store.app('plans'): 'plans'
   (the data) and 'ui' (which year, view and quarter were last open). In the Windows app Backup and Import use its
   Save/Open dialogs (window.top.waypointDesktop), on the web they download and upload a file. */
(function () {
  const R = window.PlanRules, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const db = window.Store.app('plans');
  window.Theme.watch();   // follow the site theme and accent when they change in the header Themes panel
  const D = () => { try { return (window.top && window.top.waypointDesktop) || null; } catch (e) { return null; } };
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const fmt = (d) => `${+d.slice(8)} ${R.MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
  const span = (q) => { const m = R.monthsOf(q); return `${R.MONTHS[m[0] - 1]}–${R.MONTHS[m[2] - 1]}`; };
  const where = (p, year) => (p.q ? `Q${p.q}${p.y === year ? '' : ' ' + p.y}` : 'Later');

  let data = R.load(db.get('plans')), day = today();
  // with no plan at all, December opens on the year ahead
  let ui = { year: R.now(day).y + (data.plans.length || day.slice(5, 7) !== '12' ? 0 : 1), view: 'year', q: 0, by: 'status', dropped: false };
  try { const u = JSON.parse(db.get('ui') || '{}'); if (data.plans.length || u.year > ui.year) Object.assign(ui, u); } catch (e) { /* keep defaults */ }
  if (!R.isYear(ui.year)) ui.year = R.now(day).y;
  if (!['year', 'quarter'].includes(ui.view)) ui.view = 'year';
  if (!['status', 'month'].includes(ui.by)) ui.by = 'status';
  const thisQ = () => (ui.year === R.now(today()).y ? R.now(today()).q : 1);
  if (![0, 1, 2, 3, 4].includes(ui.q) || !ui.q) ui.q = thisQ();
  const plan = () => R.getPlan(data, ui.year);

  // ------------------------------------------------------------------ saving, messages, undo
  let toastTimer = 0, undoTo = null;
  function say(text, opts = {}) {
    const t = $('toast'); t.hidden = false; t.className = opts.err ? 'err' : '';
    t.firstElementChild.textContent = text;
    undoTo = opts.undo || null; t.lastElementChild.hidden = !undoTo;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; undoTo = null; }, opts.err ? 9000 : 6500);
  }
  function save() {
    try { db.set('plans', R.serialize(data)); return true; } catch (e) { say("Couldn't save: this browser's storage is full or blocked. Make a backup.", { err: true }); return false; }
  }
  const saveUi = () => { try { db.set('ui', JSON.stringify(ui)); } catch (e) { /* not important */ } };
  /** Makes a change, saves it, redraws, and offers Undo when there is something to say. `text` may be a function. */
  function change(fn, text) {
    const before = R.serialize(data); let out;
    try { out = fn(); } catch (e) { data = R.load(before); say(e.message, { err: true }); render(); return false; }
    const ok = save(); render();
    const msg = typeof text === 'function' ? text(out) : text;
    if (ok && msg) say(msg, { undo: before });
    return ok;
  }
  $('toast').lastElementChild.addEventListener('click', () => {
    if (!undoTo) return;
    data = R.load(undoTo); undoTo = null; $('toast').hidden = true; save(); render();
  });
  db.onChange('plans', (v) => { data = R.load(v); undoTo = null; $('toast').hidden = true; render(); });

  // ------------------------------------------------------------------ drawing
  /** Redraws everything, keeping the scroll position and what had the focus. */
  function render() {
    day = today();
    const el = $('view'), had = document.activeElement, key = el.contains(had) && had.dataset.k, box = el.querySelector('.scroll, .board'), at = box ? [box.scrollTop, box.scrollLeft] : [0, 0];
    $('yr').textContent = ui.year;
    for (const b of $('views').children) b.setAttribute('aria-pressed', String(b.dataset.v === ui.view));
    $('backup').disabled = !data.plans.length;
    const p = plan();
    $('add').disabled = !p || !p.initiatives.length;
    el.innerHTML = notice(p) + (!p || !p.initiatives.length ? nothing(p) : ui.view === 'year' ? yearView(p) : quarterView(p));
    const now = el.querySelector('.scroll, .board'); if (now) { now.scrollTop = at[0]; now.scrollLeft = at[1]; }
    if (key) { const f = el.querySelector(`[data-k="${key}"]`); if (f) f.focus({ preventScroll: true }); }
  }
  const nothing = () => `<div class="pane none"><strong>Nothing planned for ${ui.year} yet</strong><span>Start with one big thing you want from the year, and how you will know you got it.</span><button type="button" class="primary" data-newini>+ Initiative</button></div>`;
  function notice(p) {
    const late = R.due(data, day)[0], n = R.now(day);
    if (late) return `<div class="note"><span><b>Q${late.q} ${late.year} is over</b> with ${plural(late.n, 'unfinished task')}. Decide what happens to ${late.n === 1 ? 'it' : 'them'}.</span><button type="button" class="primary" data-review="${late.year}-${late.q}">Review Q${late.q}</button></div>`;
    if (p && p.year === n.y && !p.started[n.q] && !p.reviews[n.q] && R.inQuarter(p, n.q).some(R.open)) return `<div class="note"><span><b>Happy with Q${n.q}?</b> Start it to keep the plan as it is now. The review then shows what was added along the way.</span><button type="button" data-start="${n.q}">Start Q${n.q}</button></div>`;
    return '';
  }
  function quarterButton(p, q) {
    const ph = R.phase(p.year, q, day), left = R.inQuarter(p, q).some(R.open);
    if (p.reviews[q] && !(left && ph === 'past')) return `<button type="button" data-result="${q}" title="See how Q${q} went">Result</button>`;
    return ph !== 'next' && R.inQuarter(p, q).length ? `<button type="button" data-review="${p.year}-${q}" title="Close Q${q}: decide what moves on">Review</button>` : '';
  }
  function count(p, q) {
    const r = R.room(p, q), g = R.progress(R.inQuarter(p, q));
    return `<small${r.over ? ' class="over" title="More tasks than the limit you set"' : ''}>${r.cap && q ? `${r.n} of ${r.cap} tasks${r.over ? ', too many' : ''}` : g.total ? `${g.done} of ${g.total} done` : span2(q)}</small>`;
  }
  const span2 = (q) => (q ? 'empty' : 'no date yet');

  function card(p, i, t, board) {
    const bits = [];
    if (board) bits.push(esc(i.title));
    if (t.month && !(board && ui.by === 'month')) bits.push(R.MONTHS[t.month - 1]);
    if (t.moves.length) bits.push(`<span${t.moves.length > R.OFTEN ? ' class="often"' : ''}>moved ${t.moves.length}×</span>`);
    if (t.notes) bits.push('notes');
    if (t.status === 'dropped') bits.push('dropped' + (t.why ? ': ' + esc(t.why) : ''));
    return `<div class="card t-${t.status}" draggable="true" data-t="${t.id}"><button type="button" class="tick" data-tick data-k="c${t.id}" aria-pressed="${t.status === 'done'}" aria-label="Done: ${esc(t.title)}" title="${t.status === 'done' ? 'Mark as not done' : 'Mark as done'}"></button><button type="button" class="tname" data-open data-k="t${t.id}">${esc(t.title)}</button>${bits.length ? `<small>${bits.join(' · ')}</small>` : ''}</div>`;
  }
  const shown = (t) => ui.dropped || t.status !== 'dropped';

  function yearView(p) {
    const gone = R.tasksOf(p).filter((t) => t.status === 'dropped').length, now = R.now(day), cols = [1, 2, 3, 4, 0];
    const cls = (q) => (p.year === now.y && q === now.q ? ' now' : '') + (q ? '' : ' last');
    let g = `<div class="qh corner"><b>Initiatives</b></div>` + cols.map((q) => `<div class="qh${cls(q)}" data-q="${q}"><div><b>${q ? `Q${q} <small>${span(q)}</small>` : 'Later'}</b>${count(p, q)}</div>${q ? quarterButton(p, q) : ''}</div>`).join('');
    for (const i of p.initiatives) {
      const pr = R.progress(i.tasks), m = R.reached(i);
      g += `<div class="ini" data-i="${i.id}"><button type="button" class="iname" data-ini data-k="i${i.id}">${esc(i.title)}</button>${i.outcome ? `<p>${esc(i.outcome)}</p>` : ''}
        ${m == null ? '' : `<div class="meter">${i.now || 0} of ${i.target}${i.unit ? ' ' + esc(i.unit) : ''}<i style="--p:${(m * 100).toFixed(1)}%"></i></div>`}
        <div class="facts">${i.health ? `<span class="pill h-${i.health}">${R.HEALTH[i.health]}</span>` : ''}<span class="dim">${pr.total ? `${pr.done} of ${plural(pr.total, 'task')} done` : 'no tasks yet'}</span></div></div>`;
      for (const q of cols) g += `<div class="cell${cls(q)}" data-q="${q}" data-i="${i.id}" data-drop>${i.tasks.filter((t) => t.q === q && shown(t)).map((t) => card(p, i, t)).join('')}<button type="button" class="plus" data-new data-k="n${i.id}-${q}" aria-label="Add a task to ${esc(i.title)}, ${q ? 'Q' + q : 'Later'}">+ Task</button></div>`;
    }
    return `<div class="head"><input id="theme" maxlength="200" autocomplete="off" aria-label="What the year is about" placeholder="What is ${p.year} about?" value="${esc(p.theme)}" />
        ${gone ? `<button type="button" data-dropped aria-pressed="${ui.dropped}">${ui.dropped ? 'Hide' : 'Show'} ${gone} dropped</button>` : ''}
        <label title="A quarter with more tasks than this is marked. Leave it empty for no limit.">Limit per quarter <input id="cap" type="number" min="1" max="99" value="${p.cap || ''}" placeholder="–" /> tasks</label></div>
      <div class="seg" id="pick" role="group" aria-label="Quarter">${cols.map((q) => `<button type="button" data-pick="${q}" data-k="p${q}" aria-pressed="${(ui.later ? 0 : ui.q) === q}">${q ? 'Q' + q : 'Later'}</button>`).join('')}</div>
      <div class="pane scroll"><div class="grid" data-pick="${ui.later ? 0 : ui.q}">${g}<div class="addrow"><button type="button" class="plus" data-newini data-k="ni">+ Initiative</button></div></div></div>`;
  }

  function quarterView(p) {
    const q = ui.q, cols = ui.by === 'status' ? ['todo', 'doing', 'done'].map((s) => ({ key: s, name: R.STATUS[s], has: (t) => t.status === s })) : [0, ...R.monthsOf(q)].map((m) => ({ key: m, name: m ? R.MONTHS[m - 1] : 'Any time', has: (t) => t.month === m }));
    const tasks = p.initiatives.flatMap((i) => i.tasks.filter((t) => t.q === q && t.status !== 'dropped').map((t) => ({ i, t })));
    return `<div class="head"><div class="seg" role="group" aria-label="Quarter">${R.QS.map((n) => `<button type="button" data-pick="${n}" data-k="p${n}" aria-pressed="${q === n}">Q${n}</button>`).join('')}</div>
        <span>${span(q)} ${p.year}</span>${count(p, q)}<div class="seg" role="group" aria-label="Columns"><button type="button" data-by="status" data-k="bs" aria-pressed="${ui.by === 'status'}">By status</button><button type="button" data-by="month" data-k="bm" aria-pressed="${ui.by === 'month'}">By month</button></div><span class="grow"></span>${quarterButton(p, q)}</div>
      <div class="board">${cols.map((c) => { const mine = tasks.filter((x) => c.has(x.t)); return `<section class="pane col" data-col="${c.key}" data-drop><h3>${c.name} <span>${mine.length}</span></h3>${mine.map((x) => card(p, x.i, x.t, true)).join('')}<button type="button" class="plus" data-new data-k="n${c.key}" aria-label="Add a task: ${c.name}">+ Task</button></section>`; }).join('')}</div>`;
  }

  // ------------------------------------------------------------------ what happens to a task
  const often = (t, moved) => (moved && t.moves.length > R.OFTEN ? ` That's ${t.moves.length} times now: maybe split it, or drop it.` : '');
  function tick(id) {
    const f = R.find(data, id); if (!f) return;
    const done = f.task.status === 'done';
    change(() => R.setStatus(f.task, done ? 'todo' : 'done', day), done ? 'Back to To do.' : 'Done. Nice!');
  }
  /** A card was dropped on `box`, before the card `beforeId` (or at the end). */
  function dropped(id, box, beforeId) {
    const f = R.find(data, id); if (!f || !box) return;
    const { task, plan: p } = f;
    if (box.dataset.col) {
      const k = box.dataset.col;
      if (ui.by === 'status' ? task.status === k : task.month === +k) return;
      return change(() => (ui.by === 'status' ? R.setStatus(task, k, day) : R.setMonth(task, +k)), ui.by === 'status' ? `Moved to ${R.STATUS[k]}.` : +k ? `Planned for ${R.MONTHS[k - 1]}.` : 'No month set.');
    }
    const q = +box.dataset.q, i = +box.dataset.i, same = q === task.q && i === f.initiative.id;
    if (same && beforeId === id) return;
    change(() => { const m = R.setQuarter(p, task, q, day); R.setInitiative(data, task, i, beforeId); return m; }, (m) => (same ? '' : `Moved to ${q ? 'Q' + q : 'Later'}.` + often(task, m)));
  }

  // ------------------------------------------------------------------ dialogs
  const dlg = $('dlg');
  function openDialog(html, submit, wide) {
    dlg.innerHTML = html; dlg.className = wide ? 'wide' : '';
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    const first = dlg.querySelector('[autofocus]'); if (first) first.focus();
    dlg.querySelector('[data-cancel]').onclick = () => dlg.close();
    const form = dlg.querySelector('form');
    if (submit) form.onsubmit = (e) => { e.preventDefault(); submit((n) => dlg.querySelector(`[name="${n}"]`).value, (m) => { dlg.querySelector('.err').textContent = m; }); };
  }
  dlg.addEventListener('close', () => { if (!dlg.open) dlg.innerHTML = ''; });   // the event comes late: the next window may be open already
  const foot = (label, del) => `<div class="err" role="alert"></div><div class="actions">${del ? `<button type="button" class="danger" data-del>${del}</button>` : ''}<button type="button" data-cancel>Cancel</button><button class="primary">${label}</button></div>`;
  const options = (list, on) => list.map(([v, n]) => `<option value="${esc(v)}"${String(v) === String(on) ? ' selected' : ''}>${esc(n)}</option>`).join('');

  function initiativeDialog(id) {
    if (dlg.open) return;
    const p = plan(), i = id && p ? p.initiatives.find((x) => x.id === id) : null, v0 = i || { title: '', outcome: '', now: null, target: null, unit: '', health: '' };
    const n = (x) => (x == null ? '' : x), at = i ? p.initiatives.indexOf(i) : 0;
    openDialog(`<form novalidate><h2>${i ? 'Initiative' : 'New initiative'}</h2>
      <label>Name<input name="title" maxlength="120" autocomplete="off" value="${esc(v0.title)}" placeholder="One big thing for ${ui.year}"${i ? '' : ' autofocus'}></label>
      <label>Expected outcome<input name="outcome" maxlength="300" autocomplete="off" value="${esc(v0.outcome)}" placeholder="How will you know it worked?"></label>
      <div class="three"><label>Now<input name="now" type="number" step="any" value="${n(v0.now)}"></label><label>Goal<input name="target" type="number" step="any" value="${n(v0.target)}"></label><label>Counted in<input name="unit" maxlength="40" autocomplete="off" value="${esc(v0.unit)}" placeholder="books, km…"></label></div>
      <p class="dim">A number is optional. Leave the goal empty if the outcome has none.</p>
      <label>How is it going?<select name="health">${options(Object.entries(R.HEALTH), v0.health)}</select></label>
      ${i && p.initiatives.length > 1 ? `<div class="actions" style="justify-content:flex-start;margin-top:14px"><button type="button" data-shift="-1"${at ? '' : ' disabled'}>Move up</button><button type="button" data-shift="1"${at < p.initiatives.length - 1 ? '' : ' disabled'}>Move down</button></div>` : ''}
      ${foot(i ? 'Save' : 'Add', i ? 'Delete' : '')}</form>`, (v, fail) => {
      const f = {}; for (const k of ['title', 'outcome', 'now', 'target', 'unit', 'health']) f[k] = v(k);
      if (!f.title.trim()) return fail('Give the initiative a name.');
      dlg.close();
      if (i) { const cur = plan() && plan().initiatives.find((x) => x.id === id); if (cur) change(() => R.editInitiative(cur, f), 'Saved.'); } else change(() => R.addInitiative(data, ui.year, f), `Added ${f.title.trim()}.`);
    });
    if (!i) return;
    dlg.querySelector('[data-del]').onclick = () => { dlg.close(); change(() => R.removeInitiative(plan(), id), `Deleted ${i.title}${i.tasks.length ? ` and its ${plural(i.tasks.length, 'task')}` : ''}.`); };
    dlg.querySelectorAll('[data-shift]').forEach((b) => { b.onclick = () => { dlg.close(); change(() => R.shiftInitiative(plan(), id, +b.dataset.shift), 'Moved.'); }; });
  }

  /** Edits a task, or adds one with what is already known about it ({ i, q, month, status }). */
  function taskDialog(id, preset = {}) {
    const p = plan(); if (dlg.open || !p || !p.initiatives.length) return;
    const f0 = id ? R.find(data, id) : null, t = f0 ? f0.task : { title: '', notes: '', q: ui.view === 'year' && ui.later ? 0 : ui.q, month: 0, status: 'todo', moves: [], ...preset }, ini = f0 ? f0.initiative.id : preset.i || p.initiatives[0].id;
    const months = (q, on) => options([[0, 'Any time'], ...R.monthsOf(q).map((m) => [m, R.MONTHS[m - 1]])], on);
    openDialog(`<form novalidate><h2>${id ? 'Task' : 'New task'}</h2>
      <label>What needs to happen?<input name="title" maxlength="200" autocomplete="off" value="${esc(t.title)}"${id ? '' : ' autofocus'}></label>
      <label>Initiative<select name="i">${options(p.initiatives.map((i) => [i.id, i.title]), ini)}</select></label>
      <div class="three"><label>Quarter<select name="q">${options([...R.QS.map((q) => [q, `Q${q} (${span(q)})`]), [0, 'Later']], t.q)}</select></label><label>Month<select name="month">${months(t.q, t.month)}</select></label><label>Status<select name="status">${options(Object.entries(R.STATUS), t.status)}</select></label></div>
      <label data-why hidden>Why drop it? (optional)<input name="why" maxlength="300" autocomplete="off" value="${esc(t.why || '')}"></label>
      <label>Notes<textarea name="notes" rows="4" maxlength="10000">${esc(t.notes)}</textarea></label>
      ${t.moves.length ? `<h3>Moved ${t.moves.length}×</h3><ul class="moves">${t.moves.map((m) => `<li>${where(m.from, p.year)} → ${where(m.to, p.year)}${m.d ? ` <span class="dim">${fmt(m.d)}</span>` : ''}${m.why ? `<br>${esc(m.why)}` : ''}</li>`).join('')}</ul>` : ''}
      ${foot(id ? 'Save' : 'Add', id ? 'Delete' : '')}</form>`, (v, fail) => {
      const f = { title: v('title'), notes: v('notes'), q: +v('q'), month: +v('month'), status: v('status'), why: v('why') };
      if (!f.title.trim()) return fail('Give the task a name.');
      const to = plan().initiatives.find((i) => i.id === +v('i'));
      if (!to) return fail('That initiative is gone.');
      dlg.close();
      if (!id) return change(() => { const n = R.addTask(data, to, { ...f, doneOn: day }); if (f.status === 'dropped') n.why = f.why.trim(); }, () => { const r = R.room(plan(), f.q); return `Added to ${f.q ? 'Q' + f.q : 'Later'}.` + (f.q && r.over ? ` That's ${r.n} tasks, over your limit of ${r.cap}.` : ''); });
      const cur = R.find(data, id); if (!cur) return;
      change(() => {
        cur.task.title = f.title.replace(/\s+/g, ' ').trim(); cur.task.notes = f.notes;
        const m = R.setQuarter(cur.plan, cur.task, f.q, day); R.setMonth(cur.task, f.month); R.setStatus(cur.task, f.status, day, f.why);
        if (to !== cur.initiative) R.setInitiative(data, cur.task, to.id);
        return m;
      }, (m) => 'Saved.' + often(cur.task, m));
    });
    const q = dlg.querySelector('[name=q]'), mo = dlg.querySelector('[name=month]'), st = dlg.querySelector('[name=status]'), why = dlg.querySelector('[data-why]');
    q.onchange = () => { mo.innerHTML = months(+q.value, 0); mo.disabled = !+q.value; }; mo.disabled = !+q.value;
    st.onchange = () => { why.hidden = st.value !== 'dropped'; }; st.onchange();
    if (id) dlg.querySelector('[data-del]').onclick = () => { dlg.close(); change(() => R.removeTask(data, id), `Deleted ${t.title}.`); };
  }

  // ------------------------------------------------------------------ the review
  function reviewDialog(year, q) {
    const p = R.getPlan(data, year); if (dlg.open || !p) return;
    const tasks = R.inQuarter(p, q), left = tasks.filter(R.open), to = R.nextQuarter(year, q, day), name = where(to, year), pr = R.progress(tasks), before = p.reviews[q];
    const there = () => { const tp = R.getPlan(data, to.y); return { n: tp ? R.room(tp, to.q).n : 0, cap: tp ? tp.cap : p.cap }; };
    const live = p.initiatives.filter((i) => i.tasks.some((t) => t.q === q) || i.target);
    const choice = (t) => `<div class="rv" data-t="${t.id}"><b>${esc(t.title)}</b>${t.moves.length ? ` <span class="dim">moved ${t.moves.length}×</span>` : ''}
      <div class="seg" role="group" aria-label="${esc(t.title)}">${[['next', `Move to ${name}`], ['split', 'Partly done'], ['later', 'Later'], ['drop', 'Drop'], ['done', "It's done"]].map(([v, n]) => `<button type="button" data-do="${v}" aria-pressed="false">${n}</button>`).join('')}</div>
      <p class="dim" data-hint hidden>This one has moved ${t.moves.length} times already. Would a smaller piece get done?</p>
      <div data-split hidden><label>What got done<input data-f="did" maxlength="200" autocomplete="off" value="${esc(t.title)}"></label><label>What is left (moves to ${name})<input data-f="rest" maxlength="200" autocomplete="off"></label></div>
      <label data-why hidden>Why? (optional)<input data-f="why" maxlength="300" autocomplete="off"></label></div>`;
    openDialog(`<form novalidate><h2>Review Q${q} ${year}</h2><p>${pr.total ? `${pr.done} of ${plural(pr.total, 'task')} done.` : 'No tasks.'} ${left.length ? `Decide what happens to the ${left.length === 1 ? 'other one' : `other ${left.length}`}.` : 'Nothing is left over.'}</p>
      ${left.map(choice).join('')}${left.length ? `<p class="dim" data-room></p>` : ''}
      ${live.length ? `<h3>Are the outcomes on track?</h3>${live.map((i) => `<div class="out" data-i="${i.id}"><div>${esc(i.title)}${i.outcome ? `<div class="dim">${esc(i.outcome)}</div>` : ''}</div>${i.target ? `<input type="number" step="any" data-f="now" aria-label="${esc(i.title)}: now" value="${i.now == null ? '' : i.now}" title="Now, of ${i.target}${i.unit ? ' ' + esc(i.unit) : ''}">` : '<span></span>'}<select data-f="health" aria-label="${esc(i.title)}: how is it going?">${options(Object.entries(R.HEALTH), i.health)}</select></div>`).join('')}` : ''}
      <label>What did you learn? (optional)<textarea name="note" rows="3" maxlength="4000">${esc(before ? before.note : '')}</textarea></label>${foot('Finish review')}</form>`, (v, fail) => {
      const choices = {}, outcomes = [];
      dlg.querySelectorAll('.rv').forEach((el) => { const c = { do: (el.querySelector('[aria-pressed=true]') || { dataset: {} }).dataset.do }; el.querySelectorAll('[data-f]').forEach((x) => { c[x.dataset.f] = x.value; }); choices[el.dataset.t] = c; });
      dlg.querySelectorAll('.out').forEach((el) => { const o = { id: +el.dataset.i }; el.querySelectorAll('[data-f]').forEach((x) => { o[x.dataset.f] = x.value; }); outcomes.push(o); });
      // tried on a copy first, so a missing choice leaves the dialog open and the plan as it was
      try { R.review(R.load(R.serialize(data)), year, q, choices, v('note'), day); } catch (e) { return fail(e.message); }
      const note = v('note'); dlg.close();
      const ok = change(() => {
        const cur = R.getPlan(data, year);
        for (const o of outcomes) { const i = cur.initiatives.find((x) => x.id === o.id); if (i) R.editInitiative(i, o); }
        R.review(data, year, q, choices, note, day);
      }, `Q${q} is reviewed.`);
      if (ok) resultDialog(year, q);
    }, true);
    const roomLine = () => {
      const el = dlg.querySelector('[data-room]'); if (!el) return;
      const n = dlg.querySelectorAll('.rv [data-do=next][aria-pressed=true], .rv [data-do=split][aria-pressed=true]').length, r = there();
      el.textContent = `${name} will have ${plural(r.n + n, 'task')}${r.cap ? `, your limit is ${r.cap}` : ''}.`; el.style.color = r.cap && r.n + n > r.cap ? 'var(--red, #ff8f84)' : '';
    };
    roomLine();
    dlg.querySelector('form').onclick = (e) => {
      const b = e.target.closest('[data-do]'); if (!b) return;
      const el = b.closest('.rv'), v = b.dataset.do, t = R.find(data, +el.dataset.t);
      for (const x of b.parentNode.children) x.setAttribute('aria-pressed', String(x === b));
      el.querySelector('[data-split]').hidden = v !== 'split'; el.querySelector('[data-why]').hidden = v === 'done';
      el.querySelector('[data-hint]').hidden = !(v === 'next' && t && t.task.moves.length >= R.OFTEN);
      dlg.querySelector('.err').textContent = ''; roomLine();
      if (v === 'split') el.querySelector('[data-f=rest]').focus();
    };
  }
  function resultDialog(year, q) {
    const p = R.getPlan(data, year), r = p && p.reviews[q]; if (dlg.open || !r) return;
    const n = R.tally(r), tile = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
    openDialog(`<form method="dialog"><h2>Q${q} ${year}</h2><p class="dim">Reviewed ${fmt(r.d)}${p.started[q] ? `, started ${fmt(p.started[q].d)}` : ''}</p>
      <div class="sum">${tile(n.planned, 'planned')}${n.added ? tile(n.added, 'added later') : ''}${tile(n.done, 'done')}${n.split ? tile(n.split, 'partly done') : ''}${tile(n.moved, 'moved')}${tile(n.dropped, 'dropped')}</div>
      ${r.note ? `<h3>What you learned</h3><p class="said">${esc(r.note)}</p>` : ''}
      ${r.lines.length ? `<h3>Tasks</h3><ul class="lines">${r.lines.map((l) => `<li><span>${esc(l.title)}${l.late ? ' <span class="dim">(added later)</span>' : ''}${l.rest ? `<small>Left: ${esc(l.rest)}</small>` : ''}${l.why ? `<small>${esc(l.why)}</small>` : ''}</span><span>${R.RESULT[l.what]}${l.to.q ? `${l.what === 'split' ? ', rest' : ''} to ${where(l.to, year)}` : ''}</span></li>`).join('')}</ul>` : ''}
      <div class="actions" style="margin-top:14px"><button type="button" data-cancel class="primary">Close</button></div></form>`, null, true);
  }

  // ------------------------------------------------------------------ backup and import
  async function backup() {
    const text = JSON.stringify(R.backupFile(data), null, 2), name = `plans-backup-${today()}.json`, d = D();
    if (d && d.saveBackup) {
      try { if (await d.saveBackup(text, name)) say(`Saved a backup of ${plural(data.plans.length, 'year')}.`); } catch (e) { say("Couldn't save the backup.", { err: true }); }
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(`Downloaded a backup of ${plural(data.plans.length, 'year')}.`);
  }
  const importText = (text) => change(() => R.addBackup(data, text), (n) => `Added ${plural(n, 'initiative')} from the backup.`);

  // ------------------------------------------------------------------ wiring
  function goYear(by) { if (!R.isYear(ui.year + by)) return; ui.year += by; ui.q = thisQ(); ui.later = false; saveUi(); render(); }
  $('prev').addEventListener('click', () => goYear(-1)); $('next').addEventListener('click', () => goYear(1));
  $('views').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { ui.view = b.dataset.v; saveUi(); render(); } });
  $('add').addEventListener('click', () => taskDialog(0)); $('addini').addEventListener('click', () => initiativeDialog(0));
  const view = $('view');
  view.addEventListener('click', (e) => {
    const b = e.target.closest('button'), c = e.target.closest('.card');
    if (!b) { if (c) taskDialog(+c.dataset.t); return; }
    const x = b.dataset;
    if ('tick' in x) tick(+c.dataset.t);
    else if ('open' in x) taskDialog(+c.dataset.t);
    else if ('ini' in x) initiativeDialog(+b.closest('.ini').dataset.i);
    else if ('newini' in x) initiativeDialog(0);
    else if ('new' in x) { const s = b.closest('[data-drop]').dataset; taskDialog(0, s.col ? { q: ui.q, ...(ui.by === 'status' ? { status: s.col } : { month: +s.col }) } : { i: +s.i, q: +s.q }); }
    else if ('pick' in x) { ui.later = x.pick === '0'; if (+x.pick) ui.q = +x.pick; saveUi(); render(); }
    else if (x.by) { ui.by = x.by; saveUi(); render(); }
    else if ('dropped' in x) { ui.dropped = !ui.dropped; saveUi(); render(); }
    else if (x.start) change(() => R.start(plan(), +x.start, day), `Q${x.start} started. Good luck!`);
    else if (x.review) reviewDialog(...x.review.split('-').map(Number));
    else if (x.result) resultDialog(ui.year, +x.result);
  });
  view.addEventListener('change', (e) => {
    const p = plan(); if (!p) return;
    // saved now, drawn a moment later: drawing straight away would swallow the click that left the field
    if (e.target.id === 'theme') { p.theme = e.target.value.replace(/\s+/g, ' ').trim(); save(); }
    if (e.target.id === 'cap') { const n = R.capOf(e.target.value); if (e.target.value && !n) say('A limit goes from 1 to 99.', { err: true }); else { p.cap = n; save(); } setTimeout(() => { if (!dlg.open) render(); }, 200); }
  });
  view.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target.id === 'theme' || e.target.id === 'cap')) e.target.blur(); });

  // dragging a card; on touch screens a task is moved from its own window instead
  let drag = 0;
  const clear = () => view.querySelectorAll('.drop, .before').forEach((x) => x.classList.remove('drop', 'before'));
  const beforeOf = (box, y) => (box.dataset.col ? null : [...box.querySelectorAll('.card')].find((c) => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; }));
  view.addEventListener('dragstart', (e) => { const c = e.target.closest && e.target.closest('.card'); if (!c) return; drag = +c.dataset.t; c.classList.add('dragging'); if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.querySelector('.tname').textContent); } });
  view.addEventListener('dragover', (e) => { const box = drag && e.target.closest('[data-drop]'); clear(); if (!box) return; e.preventDefault(); box.classList.add('drop'); const b = beforeOf(box, e.clientY); if (b) b.classList.add('before'); });
  view.addEventListener('drop', (e) => { const box = drag && e.target.closest('[data-drop]'); if (!box) return; e.preventDefault(); const b = beforeOf(box, e.clientY), id = drag; drag = 0; clear(); dropped(id, box, b ? +b.dataset.t : 0); });
  view.addEventListener('dragend', () => { drag = 0; clear(); view.querySelectorAll('.dragging').forEach((x) => x.classList.remove('dragging')); });

  $('backup').addEventListener('click', backup);
  $('import').addEventListener('click', async () => {
    const d = D();
    if (d && d.openBackup) { try { const t = await d.openBackup(); if (t != null) importText(t); } catch (e) { say("Couldn't open that file.", { err: true }); } return; }
    $('file').click();
  });
  $('file').addEventListener('change', async () => {
    const f = $('file').files[0]; $('file').value = '';
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) return say('That file is too big to be a Plans backup.', { err: true });
    try { importText(await f.text()); } catch (e) { say("Couldn't read that file.", { err: true }); }
  });
  document.addEventListener('keydown', (e) => {
    if (dlg.open || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input, textarea, select'))) return;
    const k = e.key.toLowerCase();
    if (k === 'n') { e.preventDefault(); if (plan() && plan().initiatives.length) taskDialog(0); else initiativeDialog(0); }
    if (k === 'i') { e.preventDefault(); initiativeDialog(0); }
  });
  // a page left open overnight moves on to the new day, and with it the quarter
  const wake = () => { if (!document.hidden && today() !== day && !dlg.open) render(); };
  document.addEventListener('visibilitychange', wake); setInterval(wake, 60000);

  window.__plans = { get data() { return data; }, get ui() { return ui; }, render, dropped };
  render();
  if (!window.Store.available()) say('Your browser blocks storage for this page, so nothing can be saved.', { err: true });
})();
