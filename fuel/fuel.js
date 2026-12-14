'use strict';
/* Fuel's screen: the timeline of meals on the left, the whole day on the right, and the popups for meals, foods, plans
   and files. The rules are in nutrition.js (and tested); this file only shows them and asks for input.
   Saved under Store.app('fuel'): 'data' (everything) and 'ui' (what was last shown). In the Windows app Export and
   Import use its Save/Open dialogs (window.top.waypointDesktop), on the web they download and upload a file. */
(function () {
  const N = window.Nutrition, $ = (id) => document.getElementById(id);
  const db = window.Store.app('fuel');
  window.Theme.watch();   // follow the site theme and accent when they change in the header Themes panel
  const D = () => { try { return (window.top && window.top.waypointDesktop) || null; } catch (e) { return null; } };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const fmt = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('en');
  const pct = (v) => Math.round(v * 100) + '%';
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const MACROS = [['carbs', 'c1'], ['protein', 'c2'], ['fat', 'c3']];
  const nut = Object.fromEntries(N.NUTS.map((n) => [n.k, n]));
  const WITH_DV = N.NUTS.filter((n) => n.dv);

  let data = N.load(db.get('data'));
  let ui = { metric: 'carbs', detailed: false };
  try { Object.assign(ui, JSON.parse(db.get('ui') || '{}')); } catch (e) { /* keep defaults */ }
  if (!N.TARGETS.includes(ui.metric)) ui.metric = 'carbs';
  const plan = () => N.getPlan(data);
  const findMeal = (id) => plan().meals.find((m) => m.id === id);
  const mealName = (m) => m.name || N.typeOf(m.type).label;

  // ------------------------------------------------------------------ saving, with one step of undo
  let toastTimer = 0;
  function say(text, o) {
    const t = $('toast'); t.className = o && o.err ? 'err' : ''; t.textContent = text;
    if (o && o.undo) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo';
      b.onclick = () => { data = N.load(o.undo); if (store()) say('Undone'); render(); };
      t.append(b);
    }
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.textContent = ''; }, o ? 9000 : 4000);
  }
  function store() {
    try { db.set('data', N.serialize(data)); return true; } catch (e) { say("Couldn't save: this browser's storage is full or blocked. Export a copy now.", { err: true }); return false; }
  }
  /** Runs a change, saves it and draws the page. With a message, the change can be undone; without, an older Undo goes. */
  function change(fn, message) {
    const before = N.serialize(data), r = fn();
    $('toast').textContent = '';
    if (store() && message) say(typeof message === 'function' ? message(r) : message, { undo: before });
    later(); return r;
  }
  const saveUi = () => { try { db.set('ui', JSON.stringify(ui)); } catch (e) { /* not important */ } };
  db.onChange('data', (v) => { data = N.load(v); $('toast').textContent = ''; later(); });

  // ------------------------------------------------------------------ drawing
  /* Drawing replaces the page, so wait until a mouse press has finished (or its click would be lost) and put the
     keyboard focus back on the same control afterwards. */
  let down = false, waiting = false;
  const flush = () => { if (waiting && !down) { waiting = false; render(); } };
  const later = () => { waiting = true; setTimeout(flush, 0); };
  addEventListener('pointerdown', () => { down = true; }, true);
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { down = false; setTimeout(flush, 0); }, true);

  function render() {
    const p = plan(), sel = $('plans'), a = document.activeElement, key = a && a.dataset ? a.dataset.key : null;
    $('noPlans').hidden = !!p; $('app').hidden = !p; $('detailed').checked = !!ui.detailed; $('detailed').disabled = !p;
    sel.innerHTML = p ? data.plans.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('') : '<option>No plans</option>';
    sel.disabled = !p; if (p) sel.value = String(p.id);
    for (const id of ['editPlan', 'addMeal']) $(id).disabled = !p;
    $('export').disabled = !p && !data.foods.length && !data.saved.length;
    if (!p) return;
    const day = N.planSum(data, p);
    renderTimeline(p, day.on.t); renderTotals(p, day);
    if (key) { const el = document.querySelector(`[data-key="${key}"]`); if (el) el.focus({ preventScroll: true }); }
  }

  /** The energy of some foods as a ring cut by macro, with the kcal in the middle and the names and grams beside it. */
  function pie(sum, size) {
    const t = sum.t, sp = N.energySplit(t), w = Math.round(size * 0.21), r = (size - w) / 2, c = 2 * Math.PI * r, mid = size / 2;
    const parts = MACROS.filter(([k]) => sp[k] > 0), cut = parts.length > 1 ? 2 : 0;
    let at = 0;
    const arcs = parts.map(([k, cls]) => {
      const f = sp[k], a = (at + f / 2) * 2 * Math.PI - Math.PI / 2, from = at; at += f;
      return `<circle class="arc s${cls}" cx="${mid}" cy="${mid}" r="${r}" stroke-width="${w}" stroke-dasharray="${Math.max(f * c - cut, 0.5)} ${c}" transform="rotate(${from * 360 - 90} ${mid} ${mid})"><title>${nut[k].label}: ${fmt(t[k])} g, ${pct(f)} of the energy</title></circle>`
        + (f >= 0.1 ? `<text class="pl" x="${mid + r * Math.cos(a)}" y="${mid + r * Math.sin(a)}">${pct(f)}</text>` : '');
    }).join('');
    return `<div class="pie"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Energy: ${MACROS.map(([k]) => `${nut[k].label} ${pct(sp[k])}`).join(', ')}">${arcs || `<circle class="trk" cx="${mid}" cy="${mid}" r="${r}" stroke-width="${w}"/>`}<text class="kn" x="${mid}" y="${mid - size * 0.03}" style="font-size:${size * 0.19}px">${fmt(t.kcal)}</text><text class="ku" x="${mid}" y="${mid + size * 0.13}">kcal</text></svg>
      <dl>${MACROS.map(([k, cls]) => `<div><dt><i class="sw ${cls}"></i>${nut[k].label}</dt><dd class="n">${figure(sum, k)}</dd></div>`).join('')}${['fibre', 'sugar'].map((k) => `<div class="minor"><dt>${nut[k].label}</dt><dd class="n">${figure(sum, k)}</dd></div>`).join('')}</dl></div>`;
  }
  /** A number with its unit. "+" means some foods had no value for it, so the true total is higher. */
  function figure(sum, k) {
    if (sum.n && sum.miss[k] === sum.n) return '<span title="None of these foods has a value for this">?</span>';
    return `${fmt(sum.t[k])}${sum.miss[k] ? `<span title="${plural(sum.miss[k], 'food')} had no value for this, so the real total may be higher">+</span>` : ''} ${nut[k].unit}`;
  }
  /* One ring per nutrient, full at its Daily Value. They have different units, so they can't be slices of one pie. */
  const SHORT = { satfat: 'Sat fat', vitA: 'Vit A', vitC: 'Vit C', vitD: 'Vit D', vitB12: 'B12' };
  const micros = (sum, amounts) => `<div class="micros">${WITH_DV.map((n) => {
    const f = sum.t[n.k] / n.dv, miss = sum.miss[n.k], none = sum.n && miss === sum.n, c = 2 * Math.PI * 17;
    const tip = `${n.label}: ${none ? 'none of these foods has a value' : `${fmt(sum.t[n.k])} ${n.unit}, ${pct(f)} of the Daily Value (${n.dv.toLocaleString('en')} ${n.unit}${n.limit ? ', a limit to stay under' : ''})`}${miss && !none ? `. ${plural(miss, 'food')} had no value, so it may be higher` : ''}`;
    return `<div class="mi" title="${tip}"><svg width="42" height="42" viewBox="0 0 42 42" role="img" aria-label="${tip}"><circle class="trk" cx="21" cy="21" r="17" stroke-width="4"/>${f > 0 ? `<circle class="arc ${n.limit && f > 1 ? 'over' : 'fill'}" cx="21" cy="21" r="17" stroke-width="4" stroke-dasharray="${Math.min(1, f) * c} ${c}" transform="rotate(-90 21 21)"/>` : ''}<text x="21" y="21.5">${none ? '?' : (f >= 10 ? Math.round(f) + '×' : pct(f)) + (miss ? '+' : '')}</text></svg><span>${SHORT[n.k] || n.label}</span>${amounts ? `<small class="n">${figure(sum, n.k)}</small>` : ''}</div>`;
  }).join('')}</div>`;

  const gap = (t, i, only) => `<div class="gap${only ? ' only' : ''}"><button type="button" data-add="${t}" data-key="gap${i}" aria-label="Add a meal at ${t}"><i>+</i><span>Add a meal at ${t}</span></button></div>`;
  const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
  const clock = (m) => { m = Math.max(0, Math.min(1435, Math.round(m / 5) * 5)); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  function renderTimeline(p, day) {
    const ms = N.sorted(p);
    if (!ms.length) { $('timeline').innerHTML = `<div class="empty"><strong>Nothing on the timeline</strong>Click + to add the first meal.</div>${gap('08:00', 0, true)}`; return; }
    let h = gap(clock(mins(ms[0].time) - 60), 0);
    ms.forEach((m, i) => {
      const next = ms[i + 1];
      h += mealCard(m, day) + gap(next ? clock((mins(m.time) + mins(next.time)) / 2) : clock(mins(m.time) + 120), i + 1);
    });
    $('timeline').innerHTML = h;
  }
  function mealCard(m, day) {
    // a switched-off meal still shows what it would bring, faded
    const ty = N.typeOf(m.type), s = N.sum(data, m.items.filter((i) => !i.off)), t = s.t;
    const rows = m.items.map((it, i) => {
      const f = N.getFood(data, it.food), v = (k) => { const x = N.itemValue(data, it, k); return x === null ? '?' : fmt(x); };
      return `<tr class="${it.off ? 'off' : ''}"><td><input type="checkbox" data-item="${m.id}:${i}" data-key="c${m.id}:${i}"${it.off ? '' : ' checked'} aria-label="Count ${esc(f.name)}" title="Untick to see the day without it"></td><td>${esc(f.name)}</td><td class="amt"><input inputmode="decimal" autocomplete="off" data-amt="${m.id}:${i}" data-key="a${m.id}:${i}" value="${it.amount}" aria-label="Amount of ${esc(f.name)}"><span>${esc(f.unit)}</span></td><td class="n">${v('carbs')}</td><td class="n hide-sm">${v('protein')}</td><td class="n hide-sm">${v('fat')}</td><td class="n">${v('kcal')}</td></tr>`;
    }).join('');
    const part = !m.off && day.carbs && t.carbs ? `<span class="share">${pct(t.carbs / day.carbs)} of the day’s carbs</span>` : '';
    const list = `<p class="foods">${m.items.map((it) => { const f = N.getFood(data, it.food); return `<span class="${it.off ? 'off' : ''}">${esc(f.name)} <small>${it.amount} ${esc(f.unit)}</small></span>`; }).join('')}</p>`;
    const table = () => `<table class="items"><thead><tr><th></th><th>Food</th><th>Amount</th><th>Carbs (g)</th><th class="hide-sm">Protein (g)</th><th class="hide-sm">Fat (g)</th><th>kcal</th></tr></thead><tbody>${rows}</tbody></table>`;
    const body = m.items.length ? `<div class="info">${pie(s, 112)}${micros(s, ui.detailed)}</div>${ui.detailed ? table() : list}` : '<p class="note">No foods in this meal. Choose Edit to add some.</p>';
    return `<article class="node${ty.training ? ' training' : ''}${m.off ? ' off' : ''}" aria-label="${esc(mealName(m))}"><span class="time">${m.time}</span><span class="dot"></span><div class="meal">
      <div class="mh">${ui.detailed ? `<input type="checkbox" data-meal="${m.id}" data-key="m${m.id}"${m.off ? '' : ' checked'} aria-label="Count this meal" title="Untick to see the day without this meal">` : ''}<h3>${esc(ty.label)}${m.name ? `<small>${esc(m.name)}</small>` : ''}</h3>
      ${part}
      <span class="acts"><button type="button" data-edit="${m.id}" data-key="e${m.id}">Edit</button><button type="button" data-copy="${m.id}">Copy</button><button type="button" data-del="${m.id}">Delete</button></span></div>
      ${m.note ? `<p class="note">${esc(m.note)}</p>` : ''}${body}</div></article>`;
  }

  function target(k, cls, v, goal) {
    const left = goal - v, n = nut[k];
    const right = Math.round(left) < 0 ? `<span class="${k === 'protein' ? '' : 'over-t'}">${fmt(-left)} ${n.unit} over</span> ${fmt(goal)}` : `${fmt(left)} ${n.unit} left of ${fmt(goal)}`;
    return `<div class="tg"><div class="tt"><span>${n.label}</span><span class="grow n">${right}</span></div><div class="mt"><i class="${cls}" style="width:${Math.min(100, (v / goal) * 100)}%"></i></div></div>`;
  }
  function renderTotals(p, day) {
    const t = day.on.t, off = day.off, g = p.targets, k = ui.metric, unit = nut[k].unit, miss = day.on.miss[k];
    const src = N.sources(data, p, k), max = src.length ? src[0].v : 1, ts = N.trainingSplit(data, p, k), total = ts.training + ts.rest;
    const rows = src.map((s) => {
      const id = `${s.meal.id}:${s.index}`;
      const tag = ui.detailed ? 'label' : 'div';   // only the detailed view can be edited
      return `<${tag} class="src${s.on ? '' : ' off'}" title="${esc(s.food.name)}, ${s.item.amount} ${esc(s.food.unit)}">${ui.detailed ? `<input type="checkbox" data-item="${id}" data-key="r${id}"${s.on ? ' checked' : ''}${s.meal.off ? ' disabled' : ''}>` : ''}<span class="w">${esc(s.food.name)}<small>${esc(N.typeOf(s.meal.type).label)}</small></span><span class="n">${fmt(s.v)} ${unit}</span><span class="b"><i class="${k}" style="width:${(s.v / max) * 100}%"></i></span></${tag}>`;
    }).join('');
    const stat = (label, v) => `<div><span class="dim">${label}</span><b>${fmt(v)} ${unit}</b><span class="dim">${pct(v / total)}</span></div>`;
    $('totals').innerHTML = `<h2>Whole day</h2>
      ${pie(day.on, 168)}
      ${g.kcal ? target('kcal', '', t.kcal, g.kcal) : ''}${MACROS.map(([m, c]) => (g[m] ? target(m, c, t[m], g[m]) : '')).join('')}
      ${Object.keys(g).length ? '' : '<p class="dim" style="margin:8px 0 0">Set targets in Edit plan to see what is left.</p>'}
      ${off.n ? `<div class="cut"><span class="grow">Switched off: <b class="n">−${fmt(off.t.carbs)} g carbs</b>, −${fmt(off.t.protein)} g protein, −${fmt(off.t.kcal)} kcal</span><button type="button" class="btn" id="allOn">Switch on</button></div>` : ''}
      <h2>Where it comes from</h2>
      <div class="seg" role="group" aria-label="Nutrient">${['carbs', 'protein', 'fat', 'kcal'].map((x) => `<button type="button" data-metric="${x}" data-key="s${x}" aria-pressed="${x === k}">${nut[x].label}</button>`).join('')}</div>
      ${total ? `<div class="two-stat">${stat('Around training', ts.training)}${stat('Rest of the day', ts.rest)}</div>` : ''}
      ${rows ? `<p class="dim" style="margin:0 0 4px">${ui.detailed ? 'Untick a food to see the day without it.' : 'Turn on Detailed to try the day without a food.'}${miss ? ` ${plural(miss, 'food')} had no value.` : ''}</p>${rows}` : '<p class="dim">Nothing yet.</p>'}
      <h2>Micros and limits</h2>${micros(day.on, true)}
      <p class="dim" style="margin:10px 0 0">A full ring is the FDA Daily Value for an adult. Saturated fat and sodium are limits. “+” means some foods have no value, so the real total may be higher.</p>`;
  }

  // ------------------------------------------------------------------ popups
  const dlg = $('dlg'), dlg2 = $('dlg2');
  function open(d, html, wire) {
    d.innerHTML = html; if (!d.open) d.showModal();
    const f = d.querySelector('[autofocus]'); if (f) f.focus();
    d.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => d.close(); });
    wire((s) => d.querySelector(s), (m) => { d.querySelector('.err').textContent = m; });
  }
  for (const d of [dlg, dlg2]) d.addEventListener('close', () => { if (!d.open) d.innerHTML = ''; });   // it may have been opened again already
  const show = (f, k) => { const v = N.value(f, k); return v === null ? '?' : fmt(v); };
  const foodLine = (f) => `${MACROS.map(([k]) => `${nut[k].label} ${show(f, k)}`).join(' · ')} · ${show(f, 'kcal')} kcal per ${f.per} ${esc(f.unit)}`;

  /** Add or change a meal. where: 'plan', or 'saved' for the saved meals. Works on a copy until Save. */
  function mealDialog({ id, time, where = 'plan', done }) {
    const list = () => (where === 'plan' ? plan().meals : data.saved), src = id ? list().find((m) => m.id === id) : null;
    const nearest = () => { const at = mins(time || '08:00'); return N.TYPES.filter((t) => !t.training && t.k !== 'other').sort((a, b) => Math.abs(mins(a.time) - at) - Math.abs(mins(b.time) - at))[0].k; };
    const x = src ? clone(src) : { type: nearest(), time: time || '08:00', name: '', note: '', items: [] };
    const reuse = !src && where === 'plan' && data.saved.length;
    open(dlg, `<form novalidate><h2>${where === 'saved' ? 'Saved meal' : src ? 'Edit meal' : 'Add a meal'}</h2>
      ${reuse ? `<label for="m-s">Start from a saved meal</label><select id="m-s"><option value="">Nothing, start empty</option>${data.saved.map((m) => `<option value="${m.id}">${esc(mealName(m))}</option>`).join('')}</select>` : ''}
      <div class="g2"><div><label for="m-t">Category</label><select id="m-t">${N.TYPES.map((t) => `<option value="${t.k}">${t.label}</option>`).join('')}</select></div><div><label for="m-h">Time</label><input id="m-h" type="time" value="${x.time}"></div></div>
      <label for="m-n">Name (optional)</label><input id="m-n" maxlength="80" autocomplete="off" placeholder="e.g. Oats and banana">
      <label for="m-f">Foods</label>
      <div class="add"><input id="m-f" list="m-l" autocomplete="off" autofocus placeholder="${data.foods.length ? 'Type to find a food' : 'Type a name to make your first food'}"><datalist id="m-l"></datalist><input id="m-a" inputmode="decimal" autocomplete="off" placeholder="Amount" aria-label="Amount"><span class="u" id="m-u"></span><button type="button" id="m-add">Add</button></div>
      <div class="lines" id="m-i"></div><div class="sumline" id="m-sum"></div>
      <label for="m-o">Note (optional)</label><input id="m-o" maxlength="400" autocomplete="off">
      <div class="err" role="alert"></div>
      <div class="actions">${where === 'plan' ? '<button type="button" class="left" id="m-keep" title="Keep a copy under Foods &amp; meals, to reuse in any plan">Save to my meals</button>' : ''}<button type="button" data-close>Cancel</button><button class="primary">${src ? 'Save' : 'Add'}</button></div></form>`, (q, fail) => {
      const fill = () => { q('#m-t').value = x.type; q('#m-n').value = x.name; q('#m-o').value = x.note; };
      const foods = () => { q('#m-l').innerHTML = data.foods.map((f) => `<option value="${esc(f.name)}">`).join(''); };
      const total = () => { const s = N.sum(data, x.items.filter((i) => !i.off)); q('#m-sum').innerHTML = x.items.length ? `<b>${fmt(s.t.kcal)} kcal</b> · ${MACROS.map(([k]) => `${nut[k].label} <b>${fmt(s.t[k])} g</b>`).join(' · ')}` : ''; };
      const lines = () => {
        q('#m-i').innerHTML = x.items.map((it, i) => { const f = N.getFood(data, it.food); return `<div class="line"><span>${esc(f.name)}${it.off ? ' <span class="dim">(switched off)</span>' : ''}</span><input inputmode="decimal" autocomplete="off" data-i="${i}" value="${it.amount}" aria-label="Amount of ${esc(f.name)}"><span class="dim">${esc(f.unit)}</span><button type="button" data-x="${i}" aria-label="Remove ${esc(f.name)}">Remove</button></div>`; }).join('');
        total();
      };
      const typed = () => N.foodNamed(data, q('#m-f').value);
      const hint = () => { const f = typed(); q('#m-u').textContent = f ? f.unit : ''; q('#m-add').textContent = q('#m-f').value.trim() && !f ? 'New food…' : 'Add'; q('#m-a').placeholder = f ? String(f.per) : 'Amount'; };
      /** Adds the typed food. True when it is in the list; a name that is not a food yet opens the food popup instead. */
      const add = () => {
        const n = q('#m-f').value.trim(), f = typed();
        if (!n) { fail('Type a food first.'); return false; }
        if (!f) { foodDialog({ name: n, done: (nf) => { foods(); q('#m-f').value = nf.name; hint(); q('#m-a').focus(); } }); return false; }
        const a = q('#m-a').value.trim() ? N.amount(q('#m-a').value) : f.per;
        if (!a) { fail('The amount should be a number above zero.'); return false; }
        x.items.push({ food: f.id, amount: a }); q('#m-f').value = q('#m-a').value = ''; fail(''); hint(); lines(); q('#m-f').focus();
        return true;
      };
      /** Reads the form into x. False (with a message) when something is wrong. */
      const read = () => {
        if (q('#m-f').value.trim() && !add()) return false;
        for (const el of dlg.querySelectorAll('[data-i]')) if (!N.amount(el.value)) { el.focus(); fail('Every amount should be a number above zero.'); return false; }
        x.type = q('#m-t').value; x.time = q('#m-h').value || N.typeOf(x.type).time; x.name = q('#m-n').value; x.note = q('#m-o').value; fail(''); return true;
      };
      fill(); foods(); lines(); hint();
      if (reuse) q('#m-s').onchange = () => { const m = data.saved.find((s) => s.id === +q('#m-s').value); if (m) { Object.assign(x, clone({ type: m.type, name: m.name, note: m.note, items: m.items })); fill(); lines(); if (!time) q('#m-h').value = m.time; } };
      // a new meal moves to its category's usual time, unless it was placed on the timeline by hand
      q('#m-t').onchange = () => { if (!src && !time) q('#m-h').value = N.typeOf(q('#m-t').value).time; };
      q('#m-f').oninput = hint; q('#m-add').onclick = add;
      for (const s of ['#m-f', '#m-a']) q(s).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
      q('#m-i').oninput = (e) => { const a = N.amount(e.target.value); if (a) { x.items[+e.target.dataset.i].amount = a; total(); } };
      q('#m-i').onclick = (e) => { const b = e.target.closest('[data-x]'); if (b) { x.items.splice(+b.dataset.x, 1); lines(); q('#m-f').focus(); } };
      if (q('#m-keep')) q('#m-keep').onclick = () => {
        if (!read()) return;
        if (!x.items.length) return fail('Add a food before saving it to your meals.');
        const c = { ...x, off: false, items: x.items.map((i) => ({ food: i.food, amount: i.amount })) };
        change(() => N.putMeal(data, data.saved, c));
        q('#m-keep').textContent = 'Saved to my meals'; q('#m-keep').disabled = true;
      };
      dlg.querySelector('form').onsubmit = (e) => {
        e.preventDefault(); if (!read()) return;
        change(() => N.putMeal(data, list(), x, id), src ? 'Saved the meal' : 'Added the meal');
        if (done) done(); else dlg.close();
      };
    });
  }

  /** Add or change a food, on top of whatever is open. */
  function foodDialog({ id, name, done }) {
    const f = id ? N.getFood(data, id) : { name: name || '', per: 100, unit: 'g' };
    const field = (k) => `<div><label for="n-${k}">${nut[k].label} (${nut[k].unit})</label><input id="n-${k}" inputmode="decimal" autocomplete="off" value="${f[k] === undefined ? '' : f[k]}"></div>`;
    const top = ['kcal', 'carbs', 'protein', 'fat', 'fibre', 'sugar', 'satfat', 'sodium'], rest = N.KEYS.filter((k) => !top.includes(k));
    open(dlg2, `<form novalidate><h2>${id ? 'Edit food' : 'New food'}</h2>
      <label for="n-name">Name</label><input id="n-name" maxlength="80" autocomplete="off" value="${esc(f.name)}"${name ? '' : ' autofocus'}>
      <div class="g2"><div><label for="n-per">The numbers are for</label><input id="n-per" inputmode="decimal" autocomplete="off" value="${f.per}"></div><div><label for="n-unit">Unit</label><input id="n-unit" maxlength="16" autocomplete="off" value="${esc(f.unit)}" placeholder="g, ml, piece, scoop"></div></div>
      <div class="g4">${top.map(field).join('')}</div>
      <details${rest.some((k) => f[k] !== undefined) ? ' open' : ''}><summary class="dim">Vitamins and minerals</summary><div class="g4">${rest.map(field).join('')}</div></details>
      <p>Leave a box empty when you don’t know it. Without energy, it is worked out from carbs, protein and fat.</p>
      <div class="err" role="alert"></div><div class="actions"><button type="button" data-close>Cancel</button><button class="primary">${id ? 'Save' : 'Add food'}</button></div></form>`, (q, fail) => {
      if (name) q('#n-kcal').focus();
      dlg2.querySelector('form').onsubmit = (e) => {
        e.preventDefault();
        const o = { name: q('#n-name').value, per: q('#n-per').value, unit: q('#n-unit').value };
        if (!N.amount(o.per)) return fail('“The numbers are for” should be a number above zero, like 100.');
        for (const k of N.KEYS) {
          const v = q('#n-' + k).value.trim(); if (!v) continue;
          if (N.num(v) === null) { q('#n-' + k).focus(); return fail(`${nut[k].label} should be a number, like 12.5.`); }
          o[k] = v;
        }
        let r; try { r = change(() => N.putFood(data, o, id)); } catch (er) { return fail(er.message); }
        dlg2.close(); if (done) done(r);
      };
    });
  }

  /** Foods and saved meals: find, add, change, remove. */
  function libraryDialog(tab = 'foods', query = '') {
    const isFood = tab === 'foods', label = (o) => (isFood ? o.name : mealName(o));
    const tabBtn = (k, text) => `<button type="button" data-tab="${k}" aria-pressed="${tab === k}">${text}</button>`;
    open(dlg, `<h2>Foods &amp; meals</h2><div class="seg" role="group" aria-label="Show">${tabBtn('foods', `Foods (${data.foods.length})`)}${tabBtn('saved', `Saved meals (${data.saved.length})`)}</div>
      <input id="l-q" type="search" autofocus autocomplete="off" placeholder="Search" aria-label="Search" value="${esc(query)}"><div class="fl"></div>
      <div class="err" role="alert"></div>
      <div class="actions">${isFood ? '<button type="button" class="left" id="l-c" title="Oats, rice, eggs, chicken and other staples. Typical values: check them against your labels.">Add common foods</button>' : ''}<button type="button" data-close>Close</button><button type="button" class="primary" id="l-n">${isFood ? 'New food' : 'New saved meal'}</button></div>`, (q, fail) => {
      const again = () => libraryDialog(tab, q('#l-q') ? q('#l-q').value : '');
      const list = () => {
        const s = q('#l-q').value.trim().toLowerCase();
        const rows = (isFood ? data.foods : data.saved).filter((o) => label(o).toLowerCase().includes(s)).sort((a, b) => label(a).localeCompare(label(b)));
        q('.fl').innerHTML = rows.map((o) => `<div class="fi"><span><b>${esc(label(o))}</b><small>${isFood ? foodLine(o) : `${esc(N.typeOf(o.type).label)} · ${plural(o.items.length, 'food')} · ${fmt(N.sum(data, o.items).t.kcal)} kcal`}</small></span><button type="button" data-e="${o.id}">Edit</button><button type="button" data-r="${o.id}">Remove</button></div>`).join('')
          || `<div class="nothing">${s ? 'Nothing matches.' : isFood ? 'No foods yet. Make your own, or start with the common ones.' : 'No saved meals yet. Use “Save to my meals” while editing a meal.'}</div>`;
      };
      list(); q('#l-q').oninput = list;
      dlg.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => libraryDialog(b.dataset.tab); });
      const toFood = (o) => foodDialog({ ...o, done: again }), toMeal = (o) => mealDialog({ ...o, where: 'saved', done: () => libraryDialog('saved') });
      q('#l-n').onclick = () => (isFood ? toFood({}) : toMeal({}));
      if (isFood) q('#l-c').onclick = () => { if (change(() => N.addCommon(data))) again(); else fail('You already have all the common foods.'); };
      q('.fl').onclick = (e) => {
        const ed = e.target.closest('[data-e]'), rm = e.target.closest('[data-r]');
        if (ed) return isFood ? toFood({ id: +ed.dataset.e }) : toMeal({ id: +ed.dataset.e });
        if (!rm) return;
        const id = +rm.dataset.r, used = isFood ? N.usedIn(data, id).length : 0;
        if (used && !rm.dataset.sure) { rm.dataset.sure = '1'; rm.className = 'danger'; rm.textContent = `Also from ${plural(used, 'meal')}?`; return; }
        change(() => { if (isFood) N.removeFood(data, id); else data.saved = data.saved.filter((m) => m.id !== id); }, 'Removed'); again();
      };
    });
  }

  function planDialog(p) {
    const g = p ? p.targets : {};
    open(dlg, `<form novalidate><h2>${p ? 'Edit plan' : 'New plan'}</h2><label for="p-n">Name</label><input id="p-n" maxlength="60" autocomplete="off" autofocus value="${p ? esc(p.name) : ''}" placeholder="e.g. Run day, Rest day">
      <div class="g4">${N.TARGETS.map((k) => `<div><label for="p-${k}">${nut[k].label} target (${nut[k].unit})</label><input id="p-${k}" inputmode="decimal" autocomplete="off" value="${g[k] || ''}"></div>`).join('')}</div>
      <p>Targets are optional. Leave a box empty for no target.</p><div class="err" role="alert"></div>
      <div class="actions">${p ? '<button type="button" class="danger" id="p-d">Delete plan</button><button type="button" class="left" id="p-c">Make a copy</button>' : ''}<button type="button" data-close>Cancel</button><button class="primary">${p ? 'Save' : 'Create'}</button></div></form>`, (q, fail) => {
      if (p) {
        q('#p-d').onclick = () => { change(() => N.removePlan(data, p.id), `Deleted “${p.name}”`); dlg.close(); };
        q('#p-c').onclick = () => { change(() => N.copyPlan(data, p.id), (c) => `Made “${c.name}”`); dlg.close(); };
      }
      dlg.querySelector('form').onsubmit = (e) => {
        e.preventDefault(); const t = {};
        for (const k of N.TARGETS) { const v = q('#p-' + k).value.trim(); if (v && !N.amount(v)) return fail(`The ${nut[k].label.toLowerCase()} target should be a number above zero.`); if (v) t[k] = v; }
        try { change(() => N.putPlan(data, q('#p-n').value, t, p && p.id)); } catch (er) { return fail(er.message); }
        dlg.close();
      };
    });
  }

  // ------------------------------------------------------------------ files
  async function saveFile(text, name) {
    const d = D();
    if (d && d.saveBackup) { try { if (await d.saveBackup(text, name)) say('Saved ' + name); } catch (e) { say("Couldn't save the file.", { err: true }); } return; }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    say('Downloaded ' + name);
  }
  function exportDialog() {
    const p = plan();
    open(dlg, `<h2>Export</h2><label for="x-w">What</label><select id="x-w"><option value="">Everything: all foods, saved meals and plans</option>${p ? `<option value="${p.id}">Only “${esc(p.name)}” and its foods</option>` : ''}</select>
      <label for="x-t">JSON</label><textarea id="x-t" readonly spellcheck="false"></textarea><div class="err" role="alert"></div>
      <div class="actions"><button type="button" data-close>Close</button><button type="button" id="x-c">Copy</button><button type="button" class="primary" id="x-d" autofocus>Download</button></div>`, (q, fail) => {
      const fill = () => { q('#x-t').value = JSON.stringify(N.toFile(data, +q('#x-w').value || null), null, 2); q('#x-c').textContent = 'Copy'; };
      fill(); q('#x-w').onchange = fill;
      q('#x-c').onclick = async () => { try { await navigator.clipboard.writeText(q('#x-t').value); q('#x-c').textContent = 'Copied'; } catch (e) { q('#x-t').select(); fail('The browser blocked copying. The text is selected: press Ctrl+C.'); } };
      q('#x-d').onclick = () => {
        const stem = q('#x-w').value ? p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan' : 'backup';
        const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((v) => String(v).padStart(2, '0')).join('-');
        const text = q('#x-t').value; dlg.close(); saveFile(text, `fuel-${stem}-${day}.json`);
      };
    });
  }
  function importDialog() {
    open(dlg, `<h2>Import</h2><p>Paste Fuel JSON, or choose a file. It is added next to what you have; nothing is replaced.</p>
      <label for="i-t">JSON</label><textarea id="i-t" autofocus spellcheck="false" placeholder='{ "app": "fuel", "foods": [ … ], "plans": [ … ] }'></textarea><div class="err" role="alert"></div>
      <div class="actions"><button type="button" class="left" id="i-f">Choose a file…</button><button type="button" data-close>Cancel</button><button type="button" class="primary" id="i-ok">Import</button></div>`, (q, fail) => {
      const go = () => {
        let r; try { r = change(() => N.importText(data, q('#i-t').value), (x) => `Added ${plural(x.plans, 'plan')}, ${plural(x.foods, 'food')} and ${plural(x.meals, 'saved meal')}`); } catch (e) { return fail(e.message); }
        if (!r.problems.length) return dlg.close();
        open(dlg, `<h2>Imported, with some things left out</h2><div class="fl">${r.problems.map((x) => `<div class="fi"><span>${esc(x)}</span></div>`).join('')}</div><div class="actions"><button type="button" class="primary" data-close autofocus>OK</button></div>`, () => {});
      };
      q('#i-ok').onclick = go;
      q('#i-f').onclick = async () => {
        const d = D();
        if (d && d.openBackup) { try { const t = await d.openBackup(); if (t != null) { q('#i-t').value = t; go(); } } catch (e) { fail("Couldn't open that file."); } return; }
        $('file').click();
      };
      $('file').onchange = async () => {
        const f = $('file').files[0]; if (!f) return;
        if (f.size > 20 * 1024 * 1024) { $('file').value = ''; return fail('That file is too big to be a Fuel file.'); }
        try { q('#i-t').value = await f.text(); } catch (e) { return fail("Couldn't read that file."); } finally { $('file').value = ''; }
        go();
      };
    });
  }

  // ------------------------------------------------------------------ wiring
  $('plans').onchange = () => change(() => { data.cur = +$('plans').value; });
  $('newPlan').onclick = $('createFirst').onclick = () => planDialog(null);
  $('editPlan').onclick = () => planDialog(plan());
  $('addMeal').onclick = () => mealDialog({});
  $('library').onclick = () => libraryDialog();
  $('detailed').onchange = () => { ui.detailed = $('detailed').checked; saveUi(); later(); };
  $('export').onclick = exportDialog;
  $('import').onclick = $('importFirst').onclick = importDialog;
  $('app').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const x = b.dataset;
    if (x.add) mealDialog({ time: x.add });
    else if (x.edit) mealDialog({ id: +x.edit });
    else if (x.copy) change(() => N.putMeal(data, plan().meals, findMeal(+x.copy)), 'Copied the meal');
    else if (x.del) change(() => { const p = plan(); p.meals = p.meals.filter((m) => m.id !== +x.del); }, 'Deleted the meal');
    else if (x.metric) { ui.metric = x.metric; saveUi(); later(); }
    else if (b.id === 'allOn') change(() => { for (const m of plan().meals) { delete m.off; for (const i of m.items) delete i.off; } }, 'Switched everything on');
  });
  const flip = (o, on) => { if (on) delete o.off; else o.off = true; };
  $('app').addEventListener('change', (e) => {
    const el = e.target, x = el.dataset;
    if (x.meal) change(() => flip(findMeal(+x.meal), el.checked));
    else if (x.item) { const [m, i] = x.item.split(':').map(Number); change(() => flip(findMeal(m).items[i], el.checked)); }
    else if (x.amt) {
      const [m, i] = x.amt.split(':').map(Number), it = findMeal(m).items[i], a = N.amount(el.value);
      if (!a) { el.value = it.amount; say('The amount should be a number above zero. Untick a food to leave it out.', { err: true }); return; }
      change(() => { it.amount = a; });
    }
  });

  render();
})();
