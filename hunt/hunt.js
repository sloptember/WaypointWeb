'use strict';
/* Hunt's screen: the table of applications, the ticket for one job, and the funnel. The rules are in jobs.js (and
   tested); this file shows them and asks for input. Saved under Store.app('hunt'): 'jobs' (the data) and 'ui' (which
   view, filters, sort order and period were last used). In the Windows app Backup and Import use its Save/Open dialogs
   (window.top.waypointDesktop), on the web they download and upload a file. */
(function () {
  const J = window.Jobs, $ = (id) => document.getElementById(id), esc = J.esc;
  const db = window.Store.app('hunt');
  window.Theme.watch();   // follow the site theme and accent when they change in the header Themes panel
  const D = () => { try { return (window.top && window.top.waypointDesktop) || null; } catch (e) { return null; } };
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const nameOf = (j) => j.title || j.company;
  function fmt(d) {
    const x = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8));
    return `${x.getDate()} ${x.toLocaleString('en', { month: 'short' })}` + (d.slice(0, 4) === today().slice(0, 4) ? '' : ' ' + d.slice(0, 4));
  }
  function ago(d) {
    const n = J.daysBetween(d, today());
    return n === 0 ? 'today' : n === 1 ? 'yesterday' : n === -1 ? 'tomorrow' : n < 0 ? `in ${-n} days` : `${n} days ago`;
  }

  let data = J.load(db.get('jobs'));
  let ui = { view: 'jobs', on: J.GROUPS.filter((g) => g.on).map((g) => g.id), sort: 'applied', up: false, period: 'all', map: true };
  try { Object.assign(ui, JSON.parse(db.get('ui') || '{}')); } catch (e) { /* keep defaults */ }
  if (!['jobs', 'stats'].includes(ui.view)) ui.view = 'jobs';
  if (!Array.isArray(ui.on)) ui.on = J.GROUPS.filter((g) => g.on).map((g) => g.id);
  if (!['all', '90', '365'].includes(ui.period)) ui.period = 'all';
  let query = '', place = '', openId = 0, editDesc = false, day = today();

  const stOf = (j) => J.status(j, today(), data.idle);
  const groupOf = (st) => J.GROUPS.find((g) => g.has.includes(st));

  // ------------------------------------------------------------------ saving, messages, undo
  let toastTimer = 0, undoTo = null;
  function say(text, opts = {}) {
    const t = $('toast'); t.hidden = false; t.className = opts.err ? 'err' : '';
    t.firstElementChild.textContent = text;
    undoTo = opts.undo || null; t.lastElementChild.hidden = !undoTo;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; undoTo = null; }, opts.err ? 9000 : 6500);
  }
  function save() {
    try { db.set('jobs', J.serialize(data)); return true; } catch (e) { say("Couldn't save: this browser's storage is full or blocked. Make a backup.", { err: true }); return false; }
  }
  const saveUi = () => { try { db.set('ui', JSON.stringify(ui)); } catch (e) { /* not important */ } };
  /** Makes a change, saves it, redraws, and offers Undo. Says so when the job just left the filters that are on. */
  function change(fn, text, job) {
    const before = J.serialize(data);
    try { fn(); } catch (e) { say(e.message, { err: true }); render(); return false; }
    const ok = save(); render();
    if (ok && text) {
      const g = job && J.getJob(data, job.id) ? groupOf(stOf(job)) : null;
      say(text + (g && !ui.on.includes(g.id) ? ` It's under “${g.name}” now, which is hidden by the filters.` : ''), { undo: before });
    }
    return ok;
  }
  $('toast').lastElementChild.addEventListener('click', () => {
    if (!undoTo) return;
    data = J.load(undoTo); undoTo = null; $('toast').hidden = true; save(); render();
  });
  db.onChange('jobs', (v) => { data = J.load(v); undoTo = null; $('toast').hidden = true; render($('ticket').contains(document.activeElement)); });

  // ------------------------------------------------------------------ what can be done next with a job
  function moves(j) {
    const st = stOf(j), out = [], o = J.outcome(j);
    const wait = J.timeline(j).filter((e) => e.t === 'interview' && e.res === 'wait')[0];
    if (st === 'todo') out.push(['applied', 'I applied today', 1]);
    if (st === 'idle') out.push(['active', 'Set active again', 1]);
    if (!o) {
      if (wait) out.push(['pass:' + wait.id, `Passed: ${wait.name}`, wait.d <= today()], ['fail:' + wait.id, `Didn't pass: ${wait.name}`]);
      if (st !== 'todo') out.push(['reply', 'They replied']);
      out.push(['interview', J.reached(j) > 1 ? 'Another interview…' : 'Interview landed…', !wait && st !== 'todo' && st !== 'idle'], ['offer', 'Got an offer', J.reached(j) === 3], ['rejected', 'Rejected…'], ['withdrawn', 'I withdrew']);
    } else if (o.t === 'offer') out.push(['accepted', 'I accepted', 1], ['declined', 'I declined', 1], ['rejected', 'Offer fell through…']);
    else out.push(['active', 'Set active again', 1]);
    out.push(['note', 'Add a note…']);
    return out;
  }
  const SAID = {
    reply: 'Reply added.', offer: 'Congratulations on the offer!', accepted: 'Accepted. Well done!', declined: 'Offer declined.',
    withdrawn: 'Withdrawn.', active: 'Active again. The idle clock starts over today.',
  };
  function act(id, what) {
    const j = J.getJob(data, id); if (!j) return;
    const t = today();
    if (what === 'applied') return change(() => J.setField(j, 'applied', t), 'Applied today.', j);
    if (what === 'interview' || what === 'rejected' || what === 'note') return eventDialog(j, what);
    const m = what.match(/^(pass|fail):(\d+)$/);
    if (m) return change(() => J.setResult(data, j, +m[2], m[1], t), m[1] === 'pass' ? 'Passed. Nice!' : 'Marked as not passed.', j);
    if (SAID[what]) change(() => J.addEvent(data, j, { t: what, d: t }), SAID[what], j);
  }

  // ------------------------------------------------------------------ drawing
  function render(keepTicket) {
    day = today();
    for (const b of $('views').children) b.setAttribute('aria-pressed', String(b.dataset.v === ui.view));
    $('jobs').hidden = ui.view !== 'jobs'; $('stats').hidden = ui.view !== 'stats';
    if (document.activeElement !== $('idle')) $('idle').value = data.idle;
    $('backup').disabled = !data.jobs.length;
    if (ui.view === 'stats') return renderStats();
    renderList(); if (!keepTicket) renderTicket();
  }
  /** The filters, the map and the table: everything but the open ticket. */
  function renderList() { renderMap(); renderChips(); renderTable(); }

  function renderChips() {
    const n = {}; for (const j of data.jobs) { const g = groupOf(stOf(j)).id; n[g] = (n[g] || 0) + 1; }
    const all = ui.on.length === J.GROUPS.length;
    $('chips').innerHTML = J.GROUPS.map((g) => `<button type="button" data-g="${g.id}" aria-pressed="${ui.on.includes(g.id)}">${g.name} <span>${n[g.id] || 0}</span></button>`).join('') +
      `<button type="button" class="link" data-g="${all ? '*active' : '*all'}">${all ? 'Only active' : 'Show all'}</button>` +
      (place ? `<button type="button" class="place" data-g="*place" aria-pressed="true" title="Show every country again">${place === '?' ? 'No country on the map' : esc(window.Places.name(place))} ×</button>` : '');
  }

  const COLS = [['title', 'Job'], ['city', 'City'], ['country', 'Country'], ['status', 'Status'], ['applied', 'Applied'], ['reply', 'Last reply'], ['next', 'Next']];
  /** What the status buttons and the search let through, in every country: this is what the map counts. */
  function matching() {
    const q = query.trim().toLowerCase(), t = today();
    return data.jobs.map((j) => ({ j, st: stOf(j), next: J.upcoming(j, t) }))
      .filter((r) => ui.on.includes(groupOf(r.st).id) && (!q || [r.j.title, r.j.company, r.j.city, r.j.country, r.j.location, r.j.source, r.j.contact, r.j.desc].join(' ').toLowerCase().includes(q)));
  }
  let map = null;
  function renderMap() {
    const rows = matching(), here = (r) => J.countryOf(r.j) || '?';
    if (place && !rows.some((r) => here(r) === place)) place = '';   // its last job moved away or was filtered out
    $('map').hidden = !ui.map || !data.jobs.length; $('mapbtn').setAttribute('aria-pressed', String(!!ui.map)); $('mapbtn').disabled = !data.jobs.length;
    if ($('map').hidden) return;
    if (!map) map = window.HuntMap.create($('map'), {
      pick: (code) => { place = code; renderList(); },
      about: (c) => { const n = {}; for (const j of c.jobs) { const s = J.STATUS[stOf(j)].toLowerCase(); n[s] = (n[s] || 0) + 1; } return Object.keys(n).map((s) => `${n[s]} ${s}`).join(', '); },
    });
    map.update(J.countries(rows.map((r) => r.j)), rows.filter((r) => here(r) === '?').length, place);
  }
  function visible() {
    const rank = Object.keys(J.STATUS), last = ui.up ? '\uffff' : '';   // blanks go to the bottom either way
    const rows = matching().filter((r) => !place || (J.countryOf(r.j) || '?') === place);
    const key = {
      title: (r) => nameOf(r.j).toLowerCase(), city: (r) => r.j.city.toLowerCase() || last, country: (r) => r.j.country.toLowerCase() || last,
      status: (r) => pad(rank.indexOf(r.st)), applied: (r) => r.j.applied || '9999',
      reply: (r) => J.lastReply(r.j) || '9999', next: (r) => (r.next ? r.next.d : ui.up ? '9999' : ''),
    }[ui.sort] || ((r) => r.j.applied);
    return rows.sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * (ui.up ? 1 : -1) || b.j.id - a.j.id; });
  }
  const pill = (st) => `<span class="pill s-${st}">${J.STATUS[st]}</span>`;
  function replyText(j, st) {
    if (!j.applied) return '';
    const t = today(), heard = j.events.filter((e) => e.t !== 'note').flatMap((e) => [e.d, e.said || '']).filter((d) => d && d <= t).sort().pop();
    const left = data.idle - J.daysBetween(J.lastReply(j), t);
    const soon = (st === 'applied' || st === 'interview') && left <= 14 ? `<small>idle in ${plural(left, 'day')}</small>` : '';
    return (heard ? esc(ago(heard)) : '<span class="dim">none yet</span>') + soon;
  }
  function renderTable() {
    const box = $('table');
    if (!data.jobs.length) {
      box.innerHTML = `<div class="none"><strong>No applications yet</strong><span>Add the jobs you apply for, log what happens, and the Funnel shows where they stop.</span><button type="button" class="primary" data-add>+ Add a job</button></div>`;
      return;
    }
    const rows = visible();
    if (!rows.length) {
      box.innerHTML = `<div class="none"><strong>Nothing to show</strong><span>${query ? 'No job matches the search with these filters.' : 'The filters hide every job.'}</span><button type="button" data-all>Show all</button></div>`;
      return;
    }
    const top = box.scrollTop;
    box.innerHTML = `<table><thead><tr>${COLS.map(([k, n]) => `<th class="c-${k}" aria-sort="${ui.sort === k ? (ui.up ? 'ascending' : 'descending') : 'none'}"><button type="button" data-sort="${k}">${n}${ui.sort === k ? (ui.up ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}<th class="c-act"><span class="sr">Update</span></th></tr></thead><tbody>` +
      rows.map(({ j, st, next }) => `<tr data-id="${j.id}"${j.id === openId ? ' class="on"' : ''}>
        <td class="c-title"><button type="button" class="jname" title="Open">${esc(nameOf(j))}</button>${j.title && (j.company || j.location) ? `<small>${esc([j.company, j.location].filter(Boolean).join(' · '))}</small>` : ''}${j.city || j.country ? `<small class="plc">${esc([j.city, j.country].filter(Boolean).join(', '))}</small>` : ''}</td>
        <td class="c-city">${esc(j.city)}</td><td class="c-country">${esc(j.country)}</td>
        <td class="c-status">${pill(st)}</td>
        <td class="c-applied">${j.applied ? esc(fmt(j.applied)) : '<span class="dim">–</span>'}</td>
        <td class="c-reply">${replyText(j, st)}</td>
        <td class="c-next">${next ? `${esc(next.name)}<small>${esc(fmt(next.d))}, ${esc(ago(next.d))}</small>` : ''}</td>
        <td class="c-act"><select aria-label="Update ${esc(nameOf(j))}"><option value="">Update</option>${moves(j).map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('')}<option value="delete">Delete</option></select></td></tr>`).join('') + '</tbody></table>';
    box.scrollTop = top;
  }

  const LABEL = { reply: 'They replied', note: 'Note', offer: 'Job offer', accepted: 'Accepted the offer', declined: 'Declined the offer', rejected: 'Rejected', withdrawn: 'Withdrew', active: 'Set active again' };
  const lists = () => `<datalist id="dl-source">${[...new Set(data.jobs.map((j) => j.source).filter(Boolean).concat(['LinkedIn', 'Company website', 'Referral', 'Recruiter', 'Indeed']))].map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
    <datalist id="dl-country">${window.Places.names().map((s) => `<option value="${esc(s)}">`).join('')}</datalist><datalist id="dl-city">${[...new Set(data.jobs.map((j) => j.city).filter(Boolean))].map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
    <datalist id="dl-how"><option value="Remote"><option value="Hybrid"><option value="On-site"></datalist>
    <datalist id="dl-why">${J.REASONS.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>`;
  const fieldRow = (j, k, label, extra = '') => `<label>${label}<input data-f="${k}" value="${esc(j[k])}" maxlength="${J.FIELDS[k] || 10}" autocomplete="off" ${extra}></label>`;
  function eventHtml(e) {
    const iv = e.t === 'interview';
    return `<li data-e="${e.id}" class="ev e-${e.t}${iv ? ' r-' + e.res : ''}">
      <div class="evh">${iv ? `<input data-ef="name" value="${esc(e.name)}" maxlength="80" aria-label="Name of this round">` : `<b>${LABEL[e.t]}</b>`}
        <input data-ef="d" type="date" value="${e.d}" aria-label="Date"><button type="button" class="x" data-del title="Remove this step" aria-label="Remove this step">×</button></div>
      ${iv ? `<div class="seg" role="group" aria-label="Result">${[['wait', 'Waiting'], ['pass', 'Passed'], ['fail', "Didn't pass"]].map(([v, n]) => `<button type="button" data-res="${v}" aria-pressed="${e.res === v}">${n}</button>`).join('')}</div>` : ''}
      ${e.t === 'rejected' ? `<input data-ef="why" list="dl-why" value="${esc(e.why)}" maxlength="80" placeholder="Reason" aria-label="Reason">` : ''}
      <textarea data-ef="note" rows="${Math.min(6, e.note.split('\n').length)}" maxlength="4000" placeholder="Add details…" aria-label="Details">${esc(e.note)}</textarea></li>`;
  }
  function renderTicket() {
    const box = $('ticket'), j = J.getJob(data, openId);
    if (!j) { openId = 0; box.hidden = true; box.innerHTML = ''; $('jobs').classList.remove('open'); return; }
    const st = stOf(j), link = J.url(j.link), top = box.scrollTop;
    box.hidden = false; $('jobs').classList.add('open');
    const text = editDesc || !j.desc;
    box.innerHTML = `${lists()}<div class="th"><span class="dim">JOB-${j.id}</span>${pill(st)}<span class="grow"></span><button type="button" class="danger" data-do="delete">Delete</button><button type="button" class="x" data-close title="Close (Esc)" aria-label="Close">×</button></div>
      <input class="big" data-f="title" value="${esc(j.title)}" maxlength="200" placeholder="Job title" aria-label="Job title" autocomplete="off">
      <input class="big2" data-f="company" value="${esc(j.company)}" maxlength="120" placeholder="Company" aria-label="Company" autocomplete="off">
      <div class="acts">${moves(j).map(([v, n, main]) => `<button type="button" data-do="${v}"${main ? ' class="primary"' : ''}>${esc(n)}</button>`).join('')}</div>
      <div class="fields">
        <label>Applied<input data-f="applied" type="date" value="${j.applied}"></label>
        ${fieldRow(j, 'location', 'Remote or office', 'list="dl-how" placeholder="Remote, hybrid…"')}
        ${fieldRow(j, 'city', 'City', 'list="dl-city"')}
        ${fieldRow(j, 'country', 'Country', 'list="dl-country"')}
        ${fieldRow(j, 'salary', 'Salary')}
        ${fieldRow(j, 'source', 'Found on', 'list="dl-source" placeholder="LinkedIn, referral…"')}
        ${fieldRow(j, 'contact', 'Contact', 'placeholder="Recruiter, email…"')}
        <label>Link${link ? ` <a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open ↗</a>` : ''}<input data-f="link" value="${esc(j.link)}" maxlength="2000" placeholder="https://…" autocomplete="off" inputmode="url"></label>
      </div>
      <div class="sech"><h3>Description</h3>${text ? '' : '<button type="button" data-editdesc>Edit</button>'}</div>
      ${text ? `<textarea class="desc" data-f="desc" maxlength="20000" placeholder="Paste the job description, links, notes… Links, **bold**, # headings and - lists work." aria-label="Description">${esc(j.desc)}</textarea>` : `<div class="rich">${J.rich(j.desc)}</div>`}
      <div class="sech"><h3>Journey</h3></div>
      <ol class="journey">${J.timeline(j).reverse().map(eventHtml).join('')}
        <li class="ev e-start"><div class="evh"><b>${j.applied ? 'Applied' : 'Not applied yet'}</b><span class="dim">${j.applied ? esc(fmt(j.applied)) + ', ' + esc(ago(j.applied)) : 'set the date above when you do'}</span></div></li></ol>`;
    box.scrollTop = top;
  }
  function openJob(id) { openId = id; editDesc = false; renderTable(); renderTicket(); $('ticket').scrollTop = 0; }
  function closeJob() {
    const was = openId; openId = 0; renderTable(); renderTicket();
    const b = $('table').querySelector(`tr[data-id="${was}"] .jname`); if (b) b.focus();
  }

  // ------------------------------------------------------------------ the funnel
  const pct = (v) => (v == null ? '–' : (v > 0 && v < 0.01 ? '<1' : Math.round(v * 100)) + '%');
  function funnelSvg(stages, width) {
    const small = width < 520, L = small ? 116 : 170, R = 50, W = Math.max(width, 280), bh = small ? 40 : 48, gap = small ? 44 : 50;
    const room = W - L - R, cx = L + room / 2, max = stages[0].n || 1, w = stages.map((s) => (s.n ? Math.max(4, (s.n / max) * room) : 0));
    const H = stages.length * bh + (stages.length - 1) * gap + 22;
    let out = `<text class="ax" x="${W}" y="12" text-anchor="end">of all</text>`;
    stages.forEach((s, i) => {
      const y = 22 + i * (bh + gap), mid = y + bh / 2;
      const tip = `${s.name}: ${s.n}` + (i ? ` (${pct(s.ofPrev)} of ${stages[i - 1].name.toLowerCase()}, ${pct(s.ofAll)} of all)` : '');
      out += `<g><title>${esc(tip)}</title><rect class="hit" x="0" y="${y}" width="${W}" height="${bh}"/><text class="nm" x="0" y="${mid - 3}">${s.name}</text><text class="ct" x="0" y="${mid + 16}">${s.n}</text>` +
        (s.n ? `<rect class="fb" x="${cx - w[i] / 2}" y="${y}" width="${w[i]}" height="${bh}" rx="4"/>` : `<line class="zero" x1="${cx - 14}" x2="${cx + 14}" y1="${mid}" y2="${mid}"/>`) +
        `<text class="pc" x="${W}" y="${mid + 5}" text-anchor="end">${pct(s.ofAll)}</text></g>`;
      const nx = stages[i + 1];
      if (!nx) return;
      const a = y + bh + 2, b = y + bh + gap - 2;
      if (s.n) out += `<path class="ft" d="M${cx - w[i] / 2} ${a}H${cx + w[i] / 2}L${cx + w[i + 1] / 2} ${b}H${cx - w[i + 1] / 2}Z"/>`;
      out += `<text class="cv" x="${cx}" y="${(a + b) / 2 + 5}" text-anchor="middle">${s.n ? `↓ ${pct(nx.ofPrev)} <tspan class="cv2">(${nx.n} of ${s.n})</tspan>` : '–'}</text>`;
    });
    const label = stages.map((s, i) => `${s.name} ${s.n}${i ? `, ${pct(s.ofPrev)} of the stage before` : ''}`).join('; ');
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${out}</svg>`;
  }
  function renderStats() {
    const box = $('stats'), t = today(), from = ui.period === 'all' ? '' : J.addDays(t, -ui.period);
    const jobs = data.jobs.filter((j) => j.applied && j.applied >= from);
    const seg = `<div class="shead"><div class="seg" id="period" role="group" aria-label="Applied in">${[['all', 'All time'], ['365', 'Last 12 months'], ['90', 'Last 90 days']].map(([v, n]) => `<button type="button" data-p="${v}" aria-pressed="${ui.period === v}">${n}</button>`).join('')}</div><span class="dim">by the date you applied</span></div>`;
    if (!jobs.length) {
      box.innerHTML = seg + `<div class="pane none"><strong>Nothing to count yet</strong><span>${data.jobs.some((j) => j.applied) ? 'You applied for nothing in this period.' : 'The funnel fills in once you add jobs with an applied date.'}</span></div>`;
      return;
    }
    const f = J.funnel(jobs, t, data.idle), rounds = J.rounds(jobs), src = J.sources(jobs), rep = J.daysToReply(jobs);
    const live = jobs.filter((j) => ['applied', 'interview'].includes(J.status(j, t, data.idle))).length;
    const tile = (n, label, sub) => `<div class="tile"><span class="lbl">${label}</span><b>${n}</b><span class="dim">${sub}</span></div>`;
    box.innerHTML = seg + `<div class="tiles">
        ${tile(live, 'Still active', `of ${plural(jobs.length, 'application')}`)}
        ${tile(pct(rep ? rep.n / jobs.length : 0), 'Heard back', `${rep ? rep.n : 0} of ${jobs.length}`)}
        ${tile(rep ? plural(rep.days, 'day') : '–', 'Typical wait', 'from applying to the first answer')}
        ${tile(jobs.filter((j) => J.outcome(j) && J.outcome(j).t === 'accepted').length, 'Accepted', `of ${plural(f[3].n, 'offer')}`)}</div>
      <div class="grid2"><section class="pane"><h3>Funnel</h3><div id="funnel"></div></section>
      <section class="pane"><h3>Where they stopped or are waiting</h3>${f.map((s) => (s.stopped.length ? `<div class="stop"><h4>${s.name === 'Job offer' ? 'At the offer' : 'After: ' + s.name.toLowerCase()} <span>${s.stopped.reduce((a, b) => a + b.n, 0)}</span></h4><ul>${s.stopped.map((x) => `<li><span>${esc(x.label)}</span><b>${x.n}</b></li>`).join('')}</ul></div>` : '')).join('')}</section>
      ${rounds.length ? `<section class="pane"><h3>Interview rounds</h3><table class="mini"><thead><tr><th>Round</th><th>Reached</th><th>Passed</th><th>Didn't pass</th><th>Waiting</th></tr></thead><tbody>${rounds.map((r) => `<tr><td>${r.round}</td><td>${r.n}</td><td>${r.pass}</td><td>${r.fail}</td><td>${r.wait}</td></tr>`).join('')}</tbody></table></section>` : ''}
      <section class="pane"><h3>Where you found them</h3><table class="mini"><thead><tr><th>Found on</th><th>Applied</th><th>Interviews</th><th>Offers</th></tr></thead><tbody>${src.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.n}</td><td>${r.interviews} <span class="dim">${pct(r.interviews / r.n)}</span></td><td>${r.offers} <span class="dim">${pct(r.offers / r.n)}</span></td></tr>`).join('')}</tbody></table></section></div>`;
    const fb = $('funnel'); fb.innerHTML = funnelSvg(f, fb.clientWidth);
  }

  // ------------------------------------------------------------------ dialogs
  const dlg = $('dlg');
  function open(html, submit) {
    dlg.innerHTML = html;
    if (!dlg.open) dlg.showModal();
    const first = dlg.querySelector('[autofocus]'); if (first) first.focus();
    dlg.querySelector('[data-cancel]').onclick = () => dlg.close();
    dlg.querySelector('form').onsubmit = (e) => { e.preventDefault(); submit((n) => dlg.querySelector(`[name="${n}"]`).value, (m) => { dlg.querySelector('.err').textContent = m; }); };
  }
  dlg.addEventListener('close', () => { dlg.innerHTML = ''; });
  const foot = (label) => `<div class="err" role="alert"></div><div class="actions"><button type="button" data-cancel>Cancel</button><button class="primary">${label}</button></div>`;

  function jobDialog() {
    if (dlg.open) return;
    open(`<form novalidate>${lists()}<h2>New job</h2>
      <label>Job title<input name="title" maxlength="200" autocomplete="off" autofocus></label>
      <div class="two"><label>Company<input name="company" maxlength="120" autocomplete="off"></label><label>Applied on<input name="applied" type="date" value="${today()}"></label></div>
      <p class="dim">Haven't applied yet? Clear the date.</p>
      <label>Link<input name="link" maxlength="2000" autocomplete="off" inputmode="url" placeholder="https://…"></label>
      <div class="two"><label>City<input name="city" maxlength="80" list="dl-city" autocomplete="off"></label><label>Country<input name="country" maxlength="80" list="dl-country" autocomplete="off"></label></div>
      <div class="two"><label>Remote or office<input name="location" maxlength="120" list="dl-how" autocomplete="off" placeholder="Remote, hybrid…"></label><label>Found on<input name="source" maxlength="60" list="dl-source" autocomplete="off"></label></div>
      <label>Description<textarea name="desc" rows="5" maxlength="20000" placeholder="Paste the job description, links, notes…"></textarea></label>${foot('Add')}</form>`, (v, fail) => {
      let j; const fields = {};
      for (const k of ['title', 'company', 'applied', 'link', 'city', 'country', 'location', 'source', 'desc']) fields[k] = v(k);
      if (!fields.title.trim() && !fields.company.trim()) return fail('Give the job a title or a company.');
      dlg.close(); ui.view = 'jobs'; saveUi(); editDesc = false;
      if (change(() => { j = J.addJob(data, fields, today()); }) && j) { say(`Added ${nameOf(j)}.` + (ui.on.includes(groupOf(stOf(j)).id) ? '' : ` It's under “${groupOf(stOf(j)).name}”, which is hidden by the filters.`)); }
    });
  }
  function eventDialog(j, t) {
    const n = j.events.filter((e) => e.t === 'interview').length + 1;
    const head = { interview: 'Interview landed', rejected: 'Rejected', note: 'Add a note' }[t];
    open(`<form novalidate>${lists()}<h2>${head}</h2><p class="dim">${esc([j.title, j.company].filter(Boolean).join(' · '))}</p>
      ${t === 'interview' ? `<label>Which round?<input name="name" maxlength="80" autocomplete="off" value="Interview ${n}" list="dl-round" autofocus></label><datalist id="dl-round">${['Recruiter call', 'Hiring manager', 'Technical interview', 'Take-home task', 'On-site', 'Final round'].map((x) => `<option value="${x}">`).join('')}</datalist>` : ''}
      ${t === 'rejected' ? `<label>Reason (pick one or type your own)<input name="why" maxlength="80" list="dl-why" autocomplete="off" autofocus></label>` : ''}
      <label>${t === 'interview' ? 'Interview date' : 'Date'}<input name="d" type="date" value="${today()}"></label>
      <label>Details${t === 'note' ? '' : ' (optional)'}<textarea name="note" rows="4" maxlength="4000"${t === 'note' ? ' autofocus' : ''}></textarea></label>${foot('Save')}</form>`, (v, fail) => {
      const e = { t, d: v('d'), note: v('note') };
      if (!J.isDate(e.d)) return fail('Pick a date.');
      if (t === 'interview') e.name = v('name');
      if (t === 'rejected') e.why = v('why');
      if (t === 'note' && !e.note.trim()) return fail('Type the note first.');
      dlg.close();
      const cur = J.getJob(data, j.id); if (!cur) return;
      change(() => J.addEvent(data, cur, e), { interview: 'Interview added. Good luck!', rejected: 'Marked as rejected.', note: 'Note added.' }[t], cur);
    });
  }
  function removeJob(id) {
    const j = J.getJob(data, id); if (!j) return;
    if (openId === id) openId = 0;
    change(() => J.removeJob(data, id), `Deleted ${nameOf(j)}.`);
  }

  // ------------------------------------------------------------------ backup and import
  async function backup() {
    const text = JSON.stringify(J.backupFile(data), null, 2), name = `hunt-backup-${today()}.json`, d = D();
    if (d && d.saveBackup) {
      try { if (await d.saveBackup(text, name)) say(`Saved a backup of ${plural(data.jobs.length, 'job')}.`); } catch (e) { say("Couldn't save the backup.", { err: true }); }
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(`Downloaded a backup of ${plural(data.jobs.length, 'job')}.`);
  }
  function importText(text) {
    const before = J.serialize(data); let r;
    try { r = J.addBackup(data, text); } catch (e) { return say(e.message, { err: true }); }
    if (save()) say(`Added ${plural(r.added, 'job')} from the backup.` + (r.skipped ? ` Left out ${r.skipped} that couldn't be read.` : ''), { undo: before });
    render();
  }

  // ------------------------------------------------------------------ wiring
  $('views').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { ui.view = b.dataset.v; saveUi(); render(); } });
  $('add').addEventListener('click', jobDialog);
  $('idle').addEventListener('change', () => {
    const n = J.idleDays($('idle').value);
    if (!n) { $('idle').value = data.idle; return say('Idle days go from 1 to 999.', { err: true }); }
    change(() => { data.idle = n; });
  });
  $('q').addEventListener('input', () => { query = $('q').value; renderList(); });
  $('mapbtn').addEventListener('click', () => { ui.map = !ui.map; saveUi(); renderList(); });
  const showAll = () => { ui.on = J.GROUPS.map((g) => g.id); saveUi(); };
  $('chips').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const g = b.dataset.g;
    if (g === '*all') showAll(); else if (g === '*place') place = ''; else if (g === '*active') ui.on = J.GROUPS.filter((x) => x.on).map((x) => x.id);
    else ui.on = ui.on.includes(g) ? ui.on.filter((x) => x !== g) : ui.on.concat(g);
    saveUi(); renderList();
    const again = $('chips').querySelector(`[data-g="${g}"]`) || $('chips').lastElementChild; again.focus();
  });
  $('table').addEventListener('click', (e) => {
    if (e.target.closest('select')) return;
    const s = e.target.closest('[data-sort]'), row = e.target.closest('tr[data-id]');
    if (s) { const k = s.dataset.sort; if (ui.sort === k) ui.up = !ui.up; else { ui.sort = k; ui.up = ['title', 'city', 'country', 'status', 'next'].includes(k); } saveUi(); renderTable(); $('table').querySelector(`[data-sort="${k}"]`).focus(); }
    else if (e.target.closest('[data-add]')) jobDialog();
    else if (e.target.closest('[data-all]')) { showAll(); place = ''; query = $('q').value = ''; render(); }
    else if (row) openJob(+row.dataset.id);
  });
  $('table').addEventListener('change', (e) => {
    const s = e.target.closest('select'); if (!s) return;
    const id = +s.closest('tr').dataset.id, v = s.value; s.value = '';
    if (v === 'delete') removeJob(id); else if (v) act(id, v);
  });
  const ticket = $('ticket');
  let later = 0;
  ticket.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const j = J.getJob(data, openId), li = b.closest('[data-e]'); if (!j) return;
    if ('close' in b.dataset) closeJob();
    else if (b.dataset.do === 'delete') removeJob(j.id);
    else if (b.dataset.do) act(j.id, b.dataset.do);
    else if ('editdesc' in b.dataset) { editDesc = true; renderTicket(); ticket.querySelector('.desc').focus(); }
    else if (li && 'del' in b.dataset) change(() => J.removeEvent(j, +li.dataset.e), 'Step removed.', j);
    else if (li && b.dataset.res) change(() => J.setResult(data, j, +li.dataset.e, b.dataset.res, today()), 'Result saved.', j);
  });
  // Fields save when you leave them. The table is redrawn a moment later: redrawing it straight away would swallow the
  // click that left the field when that click was on a table row.
  ticket.addEventListener('change', (e) => {
    const j = J.getJob(data, openId), el = e.target, li = el.closest('[data-e]'); if (!j) return;
    const f = el.dataset.f, k = el.dataset.ef;
    try {
      if (f) J.setField(j, f, el.value);
      else if (li && k) {
        const ev = j.events.find((x) => x.id === +li.dataset.e); if (!ev) return;
        if (k === 'd' && !J.isDate(el.value)) throw new Error('Pick a real date.');
        ev[k] = k === 'note' ? el.value : el.value.trim();
        if (k === 'name' && !ev.name) ev.name = 'Interview';
      } else return;
    } catch (er) { say(er.message, { err: true }); renderTicket(); return; }
    save(); clearTimeout(later);
    if (f === 'country') el.value = j.country;
    const redraw = f === 'applied' || f === 'link' || k === 'd';
    later = setTimeout(() => { renderList(); if (redraw && !(ticket.contains(document.activeElement) && document.activeElement !== el)) renderTicket(); }, 250);
  });
  ticket.addEventListener('focusout', (e) => { if (e.target.dataset.f === 'desc' && editDesc) { editDesc = false; setTimeout(() => { if (!editDesc) renderTicket(); }, 250); } });
  ticket.addEventListener('input', (e) => { if (e.target.dataset.ef === 'note') { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 2 + 'px'; } });
  $('stats').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { ui.period = b.dataset.p; saveUi(); renderStats(); } });
  $('backup').addEventListener('click', backup);
  $('import').addEventListener('click', async () => {
    const d = D();
    if (d && d.openBackup) { try { const t = await d.openBackup(); if (t != null) importText(t); } catch (e) { say("Couldn't open that file.", { err: true }); } return; }
    $('file').click();
  });
  $('file').addEventListener('change', async () => {
    const f = $('file').files[0]; $('file').value = '';
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) return say('That file is too big to be a Hunt backup.', { err: true });
    try { importText(await f.text()); } catch (e) { say("Couldn't read that file.", { err: true }); }
  });
  document.addEventListener('keydown', (e) => {
    if (dlg.open || e.ctrlKey || e.metaKey || e.altKey) return;
    const typing = e.target.closest && e.target.closest('input, textarea, select');
    if (e.key === 'Escape') { if (typing) typing.blur(); else if (openId && ui.view === 'jobs') closeJob(); return; }
    if (typing) return;
    if (e.key === 'n') { e.preventDefault(); jobDialog(); }
    if (e.key === 'm' && ui.view === 'jobs' && data.jobs.length) $('mapbtn').click();
    if (e.key === '/' && ui.view === 'jobs') { e.preventDefault(); $('q').focus(); }
  });
  let lastW = 0;
  window.addEventListener('resize', () => { const w = $('stats').clientWidth; if (ui.view === 'stats' && w && w !== lastW) { lastW = w; renderStats(); } });
  // jobs go idle when the day changes
  const newDay = () => { if (today() !== day && !dlg.open) render(ticket.contains(document.activeElement)); };
  setInterval(newDay, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) newDay(); });

  render();
  if (!window.Store.available()) say('Your browser blocks storage for this page, so nothing can be saved.', { err: true });
  window.__hunt = { get data() { return data; }, render };
})();
