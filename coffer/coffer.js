'use strict';
/* Coffer's screen: sheets, entries, recurring items, totals and graphs. The rules are in ledger.js (and tested);
   this file only shows them and asks for input. Saved under Store.app('coffer'): 'sheets' (the data) and 'ui' (which
   period, graph and filter was last used). In the Windows app the Backup and Import buttons use its Save/Open dialogs
   (window.top.waypointDesktop), on the web they download and upload a file. */
(function () {
  const L = window.Ledger, $ = (id) => document.getElementById(id);
  const db = window.Store.app('coffer');
  window.Theme.watch();   // follow the site theme and accent when they change in the header Themes panel
  const D = () => { try { return (window.top && window.top.waypointDesktop) || null; } catch (e) { return null; } };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const entries = (n) => (n === 1 ? '1 entry' : `${n} entries`);
  const monthName = (mk, long) => new Date(+mk.slice(0, 4), +mk.slice(5, 7) - 1, 1).toLocaleString('en', { month: long ? 'long' : 'short' });

  let data = L.load(db.get('sheets'));
  let ui = { mode: 'month', chart: 'trend', metric: 'out', kind: 'all' };
  try { Object.assign(ui, JSON.parse(db.get('ui') || '{}')); } catch (e) { /* keep defaults */ }
  if (!['month', 'year', 'all'].includes(ui.mode)) ui.mode = 'month';
  if (!['trend', 'compare', 'yoy', 'cats'].includes(ui.chart)) ui.chart = 'trend';
  if (!['in', 'out', 'net'].includes(ui.metric)) ui.metric = 'out';
  if (!['all', 'in', 'out'].includes(ui.kind)) ui.kind = 'all';
  let month = L.monthOf(today()), year = +today().slice(0, 4), query = '';

  const sheet = () => L.getSheet(data, data.cur);
  const none = () => !data.sheets.length;

  // ------------------------------------------------------------------ saving
  let msgTimer = 0;
  function say(text, err) {
    const m = $('msg'); m.textContent = text; m.className = 'dim' + (err ? ' err' : '');
    clearTimeout(msgTimer); if (text) msgTimer = setTimeout(() => { m.textContent = ''; }, err ? 8000 : 4500);
  }
  function save() {
    try { db.set('sheets', L.serialize(data)); return true; } catch (e) { say("Couldn't save: this browser's storage is full or blocked.", true); return false; }
  }
  const saveUi = () => { try { db.set('ui', JSON.stringify(ui)); } catch (e) { /* not important */ } };
  /** Makes the recurring entries that have come due. Called on load, after changes and when the page is shown again. */
  function due() {
    let n = 0;
    for (const s of data.sheets) n += L.materialize(s, today());
    if (n) save();
    return n;
  }
  db.onChange('sheets', (v) => { data = L.load(v); due(); render(); });

  // ------------------------------------------------------------------ the period
  const range = () => {
    if (ui.mode === 'month') return { from: month + '-01', to: month + '-31' };
    if (ui.mode === 'year') return { from: year + '-01-01', to: year + '-12-31' };
    return { from: null, to: null };
  };
  const anchorMonth = () => (ui.mode === 'month' ? month : ui.mode === 'year' ? (year === +today().slice(0, 4) ? L.monthOf(today()) : year + '-12') : L.monthOf(today()));
  const anchorYear = () => (ui.mode === 'year' ? year : ui.mode === 'month' ? +month.slice(0, 4) : +today().slice(0, 4));
  const periodLabel = () => (ui.mode === 'month' ? monthName(month, true) + ' ' + month.slice(0, 4) : ui.mode === 'year' ? String(year) : 'All time');

  // ------------------------------------------------------------------ drawing the page
  function render() {
    const has = !none();
    $('noSheets').hidden = has; $('app').hidden = !has;
    const sel = $('sheets');
    sel.innerHTML = has ? data.sheets.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('') : '<option value="">No sheets</option>';
    sel.disabled = !has; if (has) sel.value = String(data.cur);
    for (const id of ['editSheet', 'deleteSheet', 'addIn', 'addOut', 'recur', 'backup']) $(id).disabled = !has;
    if (!has) return;
    for (const b of $('mode').children) b.setAttribute('aria-pressed', String(b.dataset.m === ui.mode));
    for (const b of $('kind').children) b.setAttribute('aria-pressed', String(b.dataset.k === ui.kind));
    for (const b of $('ctabs').children) b.setAttribute('aria-pressed', String(b.dataset.c === ui.chart));
    $('nav').style.visibility = ui.mode === 'all' ? 'hidden' : 'visible';
    $('plabel').textContent = periodLabel();
    $('now').textContent = ui.mode === 'year' ? 'This year' : 'This month';
    renderCards(); renderList(); renderCharts();
  }

  /** "▲ 12% vs Nov 2026" next to a figure. For money out, up is red; for money in, up is green. */
  function delta(cur, prev, label, kind) {
    const ch = L.change(cur, prev);
    if (ch === null) return `<span class="flat">${cur === 0 && prev === 0 ? '' : 'nothing in ' + esc(label)}</span>`;
    const pct = Math.round(Math.abs(ch) * 100);
    if (pct === 0) return `<span class="flat">same as ${esc(label)}</span>`;
    const good = kind === 'out' ? ch < 0 : ch > 0;
    return `<span class="${good ? 'up' : 'down'}">${ch > 0 ? '▲' : '▼'} ${pct}%</span> vs ${esc(label)}`;
  }
  function renderCards() {
    const s = sheet(), r = range(), t = L.range(s, r.from, r.to), cur = s.cur;
    $('vIn').textContent = L.money(t.in, cur); $('vOut').textContent = L.money(t.out, cur);
    const bal = L.balance(s, r.to ? (ui.mode === 'month' ? month + '-31' : year + '-12-31') : null);
    const vt = $('vTot'); vt.textContent = L.money(bal, cur); vt.className = bal < 0 ? 'neg' : '';
    if (ui.mode === 'all') {
      $('sIn').textContent = entries(s.entries.filter((e) => e.k === 'in').length);
      $('sOut').textContent = entries(s.entries.filter((e) => e.k === 'out').length);
      $('sTot').textContent = s.open ? 'Opening balance ' + L.money(s.open, cur) : 'Everything in minus everything out';
      return;
    }
    let p, lab;
    if (ui.mode === 'month') { const pm = L.addMonths(month, -1); p = L.monthTotals(s, pm); lab = monthName(pm) + ' ' + pm.slice(0, 4); }
    else { p = L.yearTotals(s, year - 1); lab = String(year - 1); }
    $('sIn').innerHTML = delta(t.in, p.in, lab, 'in'); $('sOut').innerHTML = delta(t.out, p.out, lab, 'out');
    $('sTot').innerHTML = `${t.net >= 0 ? 'Saved' : 'Overspent'} <span class="${t.net >= 0 ? 'up' : 'down'}">${esc(L.money(Math.abs(t.net), cur))}</span> ${ui.mode === 'month' ? 'this month' : 'this year'}`;
  }

  function visibleEntries() {
    const s = sheet(), r = range(), q = query.trim().toLowerCase();
    return s.entries.filter((e) => (!r.from || e.d >= r.from) && (!r.to || e.d <= r.to) && (ui.kind === 'all' || e.k === ui.kind) &&
      (!q || e.n.toLowerCase().includes(q) || e.c.toLowerCase().includes(q))).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.id - a.id));
  }
  function renderList() {
    const s = sheet(), rows = visibleEntries();
    $('count').textContent = entries(rows.length);
    if (!rows.length) {
      const any = s.entries.length > 0;
      $('list').innerHTML = `<div class="none-here"><strong>${query || ui.kind !== 'all' ? 'Nothing matches' : 'Nothing in ' + esc(periodLabel())}</strong>${query || ui.kind !== 'all' ? 'Try a different search or filter.' : any ? 'Use “+ Money in” or “+ Money out” to add an entry, or pick another period.' : 'Use “+ Money in” or “+ Money out” to add your first entry.'}</div>`;
      return;
    }
    $('list').innerHTML = rows.map((e) => {
      const [y, m, d] = e.d.split('-');
      const dt = `${+d} ${monthName(y + '-' + m)}` + (ui.mode === 'all' ? ' ' + y.slice(2) : '');
      const sub = [e.c, e.r ? '↻ recurring' : ''].filter(Boolean).join(' · ');
      return `<button type="button" class="row" data-id="${e.id}" title="Click to edit"><span class="dt">${esc(dt)}</span><span class="what"><b${e.n ? '' : ' class="none"'}>${esc(e.n || e.c || (e.k === 'in' ? 'Money in' : 'Money out'))}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="amt ${e.k}">${e.k === 'in' ? '+' : '−'}${esc(L.money(e.a, s.cur))}</span></button>`;
    }).join('');
  }

  // ------------------------------------------------------------------ graphs
  const css = (n, f) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f;
  const COL = () => ({ in: css('--in', '#57ab5a'), out: css('--red', '#ff8f84'), acc: css('--acc', '#9db7ff'), mut: css('--mut', '#6c707a') });
  function ticks(lo, hi) {
    if (hi <= lo) hi = lo + 10000;
    const span = hi - lo, raw = span / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag, out = [];
    for (let v = Math.floor(lo / step) * step; v <= Math.ceil(hi / step) * step + 1e-9; v += step) out.push(Math.round(v));
    return out;
  }
  /** Sets up a chart area: the value scale (always including zero) and the places things go. */
  function frame(box, values) {
    const W = Math.max(box.clientWidth, 220), H = Math.max(box.clientHeight, 160), m = { l: 46, r: 8, t: 8, b: 26 };
    const tk = ticks(Math.min(0, ...values), Math.max(0, ...values)), lo = tk[0], hi = tk[tk.length - 1];
    const pw = W - m.l - m.r, ph = H - m.t - m.b, y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * ph;
    const grid = tk.map((v) => `<line class="${v === 0 ? 'zl' : 'gl'}" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${L.short(v)}</text>`).join('');
    return { W, H, m, pw, ph, y, grid };
  }
  const wrap = (f, inner, label) => `<svg width="${f.W}" height="${f.H}" viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="${esc(label)}">${f.grid}${inner}</svg>`;
  const tip = (cur, lines) => `<title>${esc(lines.join('\n'))}</title>`;
  const legend = (items) => { $('legend').innerHTML = items.map(([c, t, ln]) => `<span><i class="${ln ? 'ln' : ''}" style="--lc:${c}"></i>${esc(t)}</span>`).join(''); };

  function chartTrend(box, s) {
    const end = anchorMonth(), rows = L.trend(s, end, 12), c = COL();
    const f = frame(box, rows.flatMap((r) => [r.in, r.out, r.net]));
    const gw = f.pw / 12, bw = Math.max(3, Math.min(18, gw * 0.32));
    let bars = '', pts = [], labels = '';
    rows.forEach((r, i) => {
      const x = f.m.l + i * gw + gw / 2, z = f.y(0);
      bars += `<g>${tip(0, [monthName(r.m, true) + ' ' + r.m.slice(0, 4), 'In: ' + L.money(r.in, s.cur), 'Out: ' + L.money(r.out, s.cur), 'Net: ' + L.money(r.net, s.cur, true)])}<rect x="${x - gw / 2}" y="${f.m.t}" width="${gw}" height="${f.ph}" fill="transparent"/>` +
        `<rect x="${x - bw - 1}" y="${Math.min(z, f.y(r.in))}" width="${bw}" height="${Math.abs(z - f.y(r.in))}" rx="2" fill="${c.in}"/>` +
        `<rect x="${x + 1}" y="${Math.min(z, f.y(r.out))}" width="${bw}" height="${Math.abs(z - f.y(r.out))}" rx="2" fill="${c.out}"/></g>`;
      pts.push([x, f.y(r.net)]);
      if (gw >= 34 || i % 2 === 0) labels += `<text class="ax" x="${x}" y="${f.H - 8}" text-anchor="middle">${monthName(r.m)}${r.m.endsWith('-01') || i === 0 ? ' ’' + r.m.slice(2, 4) : ''}</text>`;
    });
    const line = `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${c.acc}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` + pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${c.acc}"/>`).join('');
    $('chartNote').textContent = `The 12 months up to ${monthName(end, true)} ${end.slice(0, 4)}. Hover or tap a month for the exact amounts.`;
    legend([[c.in, 'Money in'], [c.out, 'Money out'], [c.acc, 'Net (in − out)', true]]);
    return rows.some((r) => r.in || r.out) ? wrap(f, bars + line + labels, 'Money in, out and net for each of the last 12 months') : null;
  }

  function chartCompare(box, s) {
    const c = COL(), isYear = ui.mode === 'year';
    let sets;
    if (isYear) { const y = anchorYear(); sets = [[String(y), L.yearTotals(s, y)], [String(y - 1), L.yearTotals(s, y - 1)], [String(y - 2), L.yearTotals(s, y - 2)]]; }
    else { const m = anchorMonth(); sets = [0, -1, -12].map((n) => { const k = L.addMonths(m, n); return [monthName(k) + ' ' + k.slice(0, 4), L.monthTotals(s, k)]; }); }
    const cols = [c.acc, `color-mix(in srgb, ${c.acc} 50%, transparent)`, c.mut], groups = [['in', 'Money in'], ['out', 'Money out'], ['net', 'Net']];
    const f = frame(box, sets.flatMap(([, t]) => [t.in, t.out, t.net]));
    const gw = f.pw / 3, bw = Math.max(8, Math.min(40, gw / 5));
    let bars = '', labels = '';
    groups.forEach(([k, name], gi) => {
      const cx = f.m.l + gi * gw + gw / 2, z = f.y(0);
      sets.forEach(([lab, t], si) => {
        const x = cx + (si - 1) * (bw + 4) - bw / 2, v = t[k], y = f.y(v);
        bars += `<g>${tip(0, [lab + ' · ' + name, L.money(v, s.cur, k === 'net')])}<rect x="${x}" y="${Math.min(z, y)}" width="${bw}" height="${Math.max(1, Math.abs(z - y))}" rx="2" fill="${cols[si]}"/></g>`;
      });
      labels += `<text class="ax" x="${cx}" y="${f.H - 8}" text-anchor="middle">${name}</text>`;
    });
    const what = isYear ? 'This year, last year and the year before' : 'This month, last month and the same month last year';
    $('chartNote').textContent = what + (ui.mode === 'all' ? ' (for the current period; pick Month or Year to change it)' : '') + '.';
    legend(sets.map(([lab], i) => [cols[i], lab]));
    return sets.some(([, t]) => t.in || t.out) ? wrap(f, bars + labels, 'Comparison of money in, out and net across three periods') : null;
  }

  function chartYoy(box, s) {
    const c = COL(), y = anchorYear(), a = L.yearMonths(s, y), b = L.yearMonths(s, y - 1), k = ui.metric;
    const f = frame(box, a.concat(b).map((r) => r[k]));
    const gw = f.pw / 12, X = (i) => f.m.l + i * gw + gw / 2;
    const path = (rows, col, dash) => `<polyline points="${rows.map((r, i) => X(i) + ',' + f.y(r[k])).join(' ')}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"${dash ? ' stroke-dasharray="5 4"' : ''}/>`;
    const dots = (rows, col, yr) => rows.map((r, i) => `<circle cx="${X(i)}" cy="${f.y(r[k])}" r="3.5" fill="${col}">${tip(0, [monthName(r.m, true) + ' ' + yr, L.money(r[k], s.cur, k === 'net')])}</circle>`).join('');
    const labels = a.map((r, i) => (gw >= 34 || i % 2 === 0 ? `<text class="ax" x="${X(i)}" y="${f.H - 8}" text-anchor="middle">${monthName(r.m)}</text>` : '')).join('');
    const name = { in: 'Money in', out: 'Money out', net: 'Net' }[k];
    $('chartNote').textContent = `${name} by month, ${y} against ${y - 1}.`;
    legend([[c.acc, String(y), true], [c.mut, String(y - 1), true]]);
    return a.concat(b).some((r) => r.in || r.out) ? wrap(f, path(b, c.mut, true) + path(a, c.acc) + dots(b, c.mut, y - 1) + dots(a, c.acc, y) + labels, `${name} by month for two years`) : null;
  }

  function chartCats(box, s) {
    const c = COL(), r = range(), kind = ui.metric === 'in' ? 'in' : 'out', rows = L.byCategory(s, r.from, r.to, kind);
    $('chartNote').textContent = `Where ${kind === 'in' ? 'money came from' : 'money went'}, ${periodLabel().toLowerCase() === 'all time' ? 'all time' : 'in ' + periodLabel()}.`;
    legend([]);
    if (!rows.length) return null;
    const col = kind === 'in' ? c.in : c.out;
    return `<div class="catlist">${rows.map((g) => `<div class="cat"><div class="top2"><span>${esc(g.c)}</span><span>${esc(L.money(g.a, s.cur))} · ${Math.round(g.share * 100)}%</span></div><div class="tr"><i style="--lc:${col};width:${Math.max(1, g.share * 100)}%"></i></div></div>`).join('')}</div>`;
  }

  function renderCharts() {
    const s = sheet(), box = $('chart');
    for (const b of $('ctabs').children) b.setAttribute('aria-pressed', String(b.dataset.c === ui.chart));
    const m = $('metric'), want = ui.chart === 'yoy' ? [['out', 'Out'], ['in', 'In'], ['net', 'Net']] : ui.chart === 'cats' ? [['out', 'Out'], ['in', 'In']] : [];
    m.hidden = !want.length;
    m.innerHTML = want.map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === (ui.chart === 'cats' && ui.metric === 'net' ? 'out' : ui.metric)}">${t}</button>`).join('');
    const fn = { trend: chartTrend, compare: chartCompare, yoy: chartYoy, cats: chartCats }[ui.chart];
    const html = fn(box, s);
    box.innerHTML = html || `<div class="none-here"><strong>Nothing to draw yet</strong>Add some entries and the graph appears here.</div>`;
  }

  // ------------------------------------------------------------------ dialogs
  const dlg = $('dlg');
  function open(html, wire) {
    dlg.innerHTML = html;
    if (!dlg.open) dlg.showModal();
    const first = dlg.querySelector('[autofocus],input:not([type=radio]):not([type=hidden]),select'); if (first) first.focus();
    wire(dlg);
  }
  const close = () => { if (dlg.open) dlg.close(); };
  const fail = (m) => { const e = dlg.querySelector('.err'); if (e) e.textContent = m; };
  const kindSeg = (k) => `<div class="seg" role="radiogroup" aria-label="Type"><label><input type="radio" name="k" value="in"${k === 'in' ? ' checked' : ''}><span>Money in</span></label><label><input type="radio" name="k" value="out"${k === 'out' ? ' checked' : ''}><span>Money out</span></label></div>`;
  const centsText = (c) => (c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2));
  const catList = (s) => `<datalist id="cats">${[...new Set(L.categories(s, 'in').concat(L.categories(s, 'out')))].map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`;
  const catHint = (s, el, kind) => { const l = dlg.querySelector('#cats'); if (l) l.innerHTML = L.categories(s, kind).map((c) => `<option value="${esc(c)}">`).join(''); };

  function entryDialog(kind, id) {
    const s = sheet(), e = id ? s.entries.find((x) => x.id === id) : null;
    const k = e ? e.k : kind, t = today();
    const date = e ? e.d : t;
    const rec = e && e.r ? s.rec.find((r) => r.id === e.r) : null;
    open(`<form method="dialog" novalidate><h2>${e ? 'Edit entry' : k === 'in' ? 'Money in' : 'Money out'}</h2>
      ${kindSeg(k)}
      <div class="two"><div><label for="f-a">Amount (${esc(s.cur)})</label><input id="f-a" inputmode="decimal" autocomplete="off" value="${e ? centsText(e.a) : ''}" placeholder="0"></div>
      <div><label for="f-d">Date</label><input id="f-d" type="date" value="${date}"></div></div>
      <label for="f-n">What was it for?</label><input id="f-n" type="text" maxlength="200" autocomplete="off" value="${e ? esc(e.n) : ''}" placeholder="${k === 'in' ? 'e.g. December salary' : 'e.g. Groceries'}">
      <label for="f-c">Category (optional)</label><input id="f-c" type="text" maxlength="30" list="cats" autocomplete="off" value="${e ? esc(e.c) : ''}">${catList(s)}
      ${rec ? `<p class="hint">Made by a recurring item. Editing it changes only this month; deleting it skips this month.</p>` : ''}
      <div class="err" role="alert"></div>
      <div class="actions">${e ? '<button type="button" class="danger left" id="f-del">Delete</button>' : ''}<button type="button" id="f-x">Cancel</button><button class="primary" id="f-ok">${e ? 'Save' : 'Add'}</button></div></form>`, (d) => {
      const kindNow = () => d.querySelector('input[name=k]:checked').value;
      d.querySelectorAll('input[name=k]').forEach((r) => r.addEventListener('change', () => { catHint(s, null, kindNow()); }));
      catHint(s, null, k);
      $('f-x').onclick = close;
      if (e) {
        let armed = false;
        $('f-del').onclick = () => { if (!armed) { armed = true; $('f-del').textContent = 'Really delete?'; return; } L.removeEntry(s, e.id); save(); close(); render(); say('Deleted the entry' + (e.r ? ' (that month will not be made again)' : '')); };
      }
      d.querySelector('form').onsubmit = (ev) => {
        ev.preventDefault();
        const a = L.parseAmount($('f-a').value);
        if (a === null) return fail('Type an amount above zero, like 1500 or 1,500.50.');
        const f = { d: $('f-d').value, k: kindNow(), a, n: $('f-n').value, c: $('f-c').value };
        try { if (e) L.updateEntry(s, e.id, f); else L.addEntry(s, f); } catch (er) { return fail(er.message); }
        if (!save()) return;
        const m = L.monthOf(f.d);                         // show where it went, if it would not be visible now
        if (ui.mode === 'month' && m !== month) month = m; else if (ui.mode === 'year' && +m.slice(0, 4) !== year) year = +m.slice(0, 4);
        close(); render(); say(e ? 'Saved' : 'Added ' + (f.k === 'in' ? 'money in ' : 'money out ') + L.money(a, s.cur));
      };
    });
  }

  const CURRENCIES = ['PKR', 'USD', 'GBP', 'EUR', 'AED', 'SAR', 'INR', 'CAD', 'AUD'];
  function sheetDialog(s) {
    open(`<form method="dialog" novalidate><h2>${s ? 'Edit sheet' : 'New sheet'}</h2>
      <label for="s-n">Name</label><input id="s-n" type="text" maxlength="60" autocomplete="off" value="${s ? esc(s.name) : ''}" placeholder="e.g. Home, Shop, Savings">
      <div class="two"><div><label for="s-c">Currency</label><input id="s-c" type="text" maxlength="6" list="curs" autocomplete="off" value="${s ? esc(s.cur) : 'PKR'}"><datalist id="curs">${CURRENCIES.map((c) => `<option value="${c}">`).join('')}</datalist></div>
      <div><label for="s-o">Opening balance</label><input id="s-o" inputmode="decimal" autocomplete="off" value="${s && s.open ? centsText(Math.abs(s.open)).replace(/^/, s.open < 0 ? '-' : '') : ''}" placeholder="0"></div></div>
      <p class="hint">The opening balance is what you already had before the first entry. Currency is only a label; sheets are never converted.</p>
      <div class="err" role="alert"></div>
      <div class="actions"><button type="button" id="s-x">Cancel</button><button class="primary">${s ? 'Save' : 'Create'}</button></div></form>`, (d) => {
      $('s-x').onclick = close;
      d.querySelector('form').onsubmit = (ev) => {
        ev.preventDefault();
        const raw = $('s-o').value.trim(), neg = raw.startsWith('-') || raw.startsWith('−'), amt = raw ? L.parseAmount(raw) : 0;
        if (amt === null) return fail('The opening balance should be a number, like 25000 or -1200.');
        const open = neg ? -amt : amt, name = $('s-n').value.trim();
        if (!name) return fail('Give the sheet a name.');
        if (data.sheets.some((x) => x !== s && x.name.toLowerCase() === name.toLowerCase())) return fail('You already have a sheet with that name.');
        if (s) { s.name = name.slice(0, 60); s.cur = L.cleanCur($('s-c').value); s.open = open; }
        else L.addSheet(data, name, $('s-c').value, open);
        if (!save()) return;
        close(); render(); say(s ? 'Saved' : 'Created the sheet');
      };
    });
  }
  function deleteDialog(s) {
    open(`<form method="dialog"><h2>Delete “${esc(s.name)}”?</h2><p>This deletes the sheet with its ${entries(s.entries.length)} and ${plural(s.rec.length, 'recurring item')}. It can’t be undone. Use Backup first if you might want it back.</p>
      <div class="actions"><button type="button" id="d-x">Keep it</button><button class="danger" id="d-ok">Delete sheet</button></div></form>`, () => {
      $('d-x').onclick = close; $('d-x').focus();
      dlg.querySelector('form').onsubmit = (ev) => { ev.preventDefault(); L.removeSheet(data, s.id); save(); close(); render(); say('Deleted the sheet'); };
    });
  }

  const fmtDate = (d) => `${+d.slice(8)} ${monthName(d.slice(0, 7))} ${d.slice(0, 4)}`;
  function recurringDialog() {
    const s = sheet();
    const list = () => {
      const t = today();
      open(`<form method="dialog"><h2>Recurring</h2><p>Bills, subscriptions, a salary… anything that comes round on a schedule. Each one adds a real entry on every date it falls on, from its start date.</p>
        <div class="rlist">${s.rec.length ? s.rec.map((r) => {
          const nd = L.nextDue(r, t);
          return `<div class="ritem"><div><b>${esc(r.n || r.c || (r.k === 'in' ? 'Money in' : 'Money out'))}</b><small>${esc(L.describe(r))} · ${r.k === 'in' ? 'in' : 'out'} · from ${esc(fmtDate(r.from))}${r.to ? ' to ' + esc(fmtDate(r.to)) : ''}${nd ? ' · next ' + esc(fmtDate(nd)) : r.to ? ' · ended' : ''}${r.c ? ' · ' + esc(r.c) : ''}</small></div><span class="amt ${r.k === 'in' ? 'up' : 'down'}">${r.k === 'in' ? '+' : '−'}${esc(L.money(r.a, s.cur))}</span><div class="acts"><button type="button" data-e="${r.id}">Edit</button><button type="button" data-x="${r.id}" class="danger">Stop</button></div></div>`;
        }).join('') : '<div class="none-here"><strong>Nothing recurring yet</strong>Add rent, bills, subscriptions or a salary once and it appears on every date it is due: weekly, monthly, yearly or every few years.</div>'}</div>
        <div class="actions"><button type="button" id="r-close">Close</button><button type="button" class="primary" id="r-add">Add recurring</button></div></form>`, (d) => {
        $('r-close').onclick = close; $('r-add').onclick = () => form(null);
        d.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => form(s.rec.find((r) => r.id === +b.dataset.e)); });
        d.querySelectorAll('[data-x]').forEach((b) => {
          b.onclick = () => {
            if (b.dataset.armed) { L.removeRecurring(s, +b.dataset.x); save(); render(); say('Stopped. Entries it already made are kept.'); list(); return; }
            b.dataset.armed = '1'; b.textContent = 'Really stop?';
          };
        });
        d.querySelector('form').onsubmit = (ev) => ev.preventDefault();
      });
    };
    const form = (r) => {
      const k = r ? r.k : 'out';
      open(`<form method="dialog" novalidate><h2>${r ? 'Edit recurring' : 'Add recurring'}</h2>
        ${kindSeg(k)}
        <div class="two"><div><label for="r-a">Amount (${esc(s.cur)})</label><input id="r-a" inputmode="decimal" autocomplete="off" value="${r ? centsText(r.a) : ''}" placeholder="0"></div>
        <div><label for="r-n">What is it for?</label><input id="r-n" type="text" maxlength="200" autocomplete="off" value="${r ? esc(r.n) : ''}" placeholder="e.g. Rent"></div></div>
        <label for="r-c">Category (optional)</label><input id="r-c" type="text" maxlength="30" list="cats" autocomplete="off" value="${r ? esc(r.c) : ''}">${catList(s)}
        <label for="r-e">Repeats every</label>
        <div class="rep"><input id="r-e" type="number" min="1" max="99" step="1" value="${r ? r.every : 1}" aria-label="How many"><select id="r-u" aria-label="Weeks, months or years"></select></div>
        <div class="two"><div><label for="r-f">Starts</label><input id="r-f" type="date" value="${r ? r.from : today()}"></div>
        <div><label for="r-t">Ends (leave empty to keep going)</label><input id="r-t" type="date" value="${r && r.to ? r.to : ''}"></div></div>
        <p class="hint" id="r-sum" aria-live="polite"></p>
        <div class="err" role="alert"></div>
        <div class="actions"><button type="button" id="r-back">Back</button><button class="primary">${r ? 'Save' : 'Add'}</button></div></form>`, (d) => {
        const kindNow = () => d.querySelector('input[name=k]:checked').value;
        d.querySelectorAll('input[name=k]').forEach((x) => x.addEventListener('change', () => catHint(s, null, kindNow()))); catHint(s, null, k);
        const unitSel = $('r-u'), unitVal = () => unitSel.value || (r ? r.unit : 'month');
        const fill = () => {                                     // "week" or "weeks", following the number typed
          const n = Number($('r-e').value), one = n === 1, cur = unitSel.value || (r ? r.unit : 'month');
          unitSel.innerHTML = [['week', 'week'], ['month', 'month'], ['year', 'year']].map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${t}${one ? '' : 's'}</option>`).join('');
        };
        const current = () => ({ id: r ? r.id : 0, unit: unitVal(), every: Number($('r-e').value), from: $('r-f').value, to: $('r-t').value || null, day: +($('r-f').value || '2000-01-01').slice(8), skip: r ? r.skip : [] });
        const summary = () => {
          const c = current(), el = $('r-sum');
          if (!L.isDate(c.from) || !Number.isInteger(c.every) || c.every < 1 || c.every > 99 || (c.to && (!L.isDate(c.to) || c.to < c.from))) { el.textContent = 'Fill in how often it repeats and when it starts.'; return; }
          const n = L.pending(s, c, today()), next = L.nextDue(c, today());
          el.textContent = `${L.describe(c)}.` + (n ? ` Saving adds ${entries(n)} now (${n > 150 ? 'that is a lot: check the start date. ' : ''}everything from ${fmtDate(c.from)} up to today).` : ' Nothing is added now.') + (next ? ` Next: ${fmtDate(next)}.` : '') + (r ? ' Entries already made are not changed.' : '');
        };
        fill(); summary();
        $('r-e').addEventListener('input', () => { fill(); summary(); });
        ['r-u', 'r-f', 'r-t'].forEach((id) => $(id).addEventListener('input', summary));
        $('r-back').onclick = list;
        d.querySelector('form').onsubmit = (ev) => {
          ev.preventDefault();
          const a = L.parseAmount($('r-a').value);
          if (a === null) return fail('Type an amount above zero, like 45000.');
          const c = current(), f = { k: kindNow(), a, n: $('r-n').value, c: $('r-c').value, unit: c.unit, every: c.every, from: c.from, to: c.to };
          let made = 0;
          try { if (r) L.updateRecurring(s, r.id, f); else L.addRecurring(s, f); made = L.materialize(s, today()); } catch (er) { return fail(er.message); }
          if (!save()) return;
          render(); say(made ? `Saved, and added ${entries(made)}` : 'Saved'); list();
        };
      });
    };
    list();
  }

  // ------------------------------------------------------------------ backup and import
  async function backup() {
    if (none()) return;
    const text = JSON.stringify(L.backupFile(data), null, 2), name = `coffer-backup-${today()}.json`, d = D();
    if (d && d.saveBackup) {
      try { const where = await d.saveBackup(text, name); if (where) say(`Saved a backup of ${plural(data.sheets.length, 'sheet')}`); } catch (e) { say("Couldn't save the backup.", true); }
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(`Downloaded a backup of ${plural(data.sheets.length, 'sheet')}`);
  }
  function importText(text) {
    let r;
    try { r = L.readBackup(text); } catch (e) { return say(e.message, true); }
    if (!r.sheets.length) return say('That backup has no sheets in it.', true);
    const added = L.addSheets(data, r.sheets);
    due(); save(); render();
    say(`Added ${plural(added.length, 'sheet')} from the backup` + (r.skipped ? `; left out ${plural(r.skipped, 'unreadable sheet')}` : ''));
  }

  // ------------------------------------------------------------------ wiring
  $('sheets').addEventListener('change', () => { data.cur = +$('sheets').value; save(); render(); });
  const makeSheet = () => sheetDialog(null);
  $('newSheet').addEventListener('click', makeSheet); $('createFirst').addEventListener('click', makeSheet);
  $('editSheet').addEventListener('click', () => sheetDialog(sheet()));
  $('deleteSheet').addEventListener('click', () => deleteDialog(sheet()));
  $('addIn').addEventListener('click', () => entryDialog('in')); $('addOut').addEventListener('click', () => entryDialog('out'));
  $('recur').addEventListener('click', recurringDialog);
  $('backup').addEventListener('click', backup);
  $('import').addEventListener('click', async () => {
    const d = D();
    if (d && d.openBackup) { try { const t = await d.openBackup(); if (t != null) importText(t); } catch (e) { say("Couldn't open that file.", true); } return; }
    $('file').click();
  });
  $('file').addEventListener('change', async () => {
    const f = $('file').files[0]; $('file').value = '';
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) return say('That file is too big to be a Coffer backup.', true);
    try { importText(await f.text()); } catch (e) { say("Couldn't read that file.", true); }
  });
  $('mode').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; ui.mode = b.dataset.m; saveUi(); render(); });
  $('kind').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; ui.kind = b.dataset.k; saveUi(); render(); });
  $('ctabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; ui.chart = b.dataset.c; saveUi(); renderCharts(); });
  $('metric').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; ui.metric = b.dataset.k; saveUi(); renderCharts(); });
  const step = (n) => { if (ui.mode === 'month') month = L.addMonths(month, n); else if (ui.mode === 'year') year += n; render(); };
  $('prev').addEventListener('click', () => step(-1)); $('next').addEventListener('click', () => step(1));
  $('now').addEventListener('click', () => { month = L.monthOf(today()); year = +today().slice(0, 4); render(); });
  $('q').addEventListener('input', () => { query = $('q').value; renderList(); });
  $('list').addEventListener('click', (e) => { const r = e.target.closest('.row'); if (r) entryDialog(null, +r.dataset.id); });
  dlg.addEventListener('close', () => { dlg.innerHTML = ''; });
  window.addEventListener('resize', () => { if (!none()) renderCharts(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && due()) render(); });

  due();
  render();
  window.__coffer = { get data() { return data; }, render };
})();
