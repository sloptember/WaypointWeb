'use strict';
/* The Themes panel in the header: pick a preset, search or filter by group, and fine-tune any colour.
   The panel only changes the choice (shared/theme.js); every page, the two frames included, repaints from it.
   Changing anything after picking a preset makes the theme show as "Custom", and "Reset" goes back to the preset. */
(function () {
  const T = window.Theme;
  const btn = document.getElementById('themeBtn'), label = document.getElementById('themeBtnLabel'), panel = document.getElementById('themePanel');
  let group = 'all', query = '', detailsOpen = false;

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  /** One theme tile: a small picture of the app in that theme (header strip, two habit cards, a button), its name and its main colours. */
  function tile(p, cur) {
    const b = el('button', 'tile'); b.type = 'button'; b.dataset.id = p.id;
    b.setAttribute('aria-pressed', String(p.id === cur.preset.id));
    const t = p.t;
    const pv = el('span', 'pv'); pv.style.background = t.bg; pv.style.borderColor = t.line;
    const box = (cls, bg, border) => { const x = el('i', cls); if (bg) x.style.background = bg; if (border) x.style.borderColor = border; return x; };
    const bar = box('bar', t.panel, t.line);                         // the header strip
    bar.append(box('dot', p.acc), box('ln', t.mut));
    const r1 = box('row r1', t.card, t.line); r1.append(box('ck', p.acc), box('ln', t.text));          // a ticked habit
    const r2 = box('row r2', t.card, t.line); r2.append(box('ck off', null, t.mut), box('ln', t.mut)); // an open one
    pv.append(bar, r1, r2, box('btn', p.acc));
    const foot = el('span', 'foot'), nm = el('span', 'nm', p.name), sw = el('span', 'sw');
    for (const c of [t.bg, t.card, t.text, p.acc]) { const d = el('i'); d.style.background = c; sw.append(d); }
    foot.append(nm, sw);
    b.append(pv, foot);
    b.title = p.name;
    b.onclick = () => { T.choose(p.id); refresh(); };
    return b;
  }

  function contrastNote(cur) {
    const t = cur.tokens, worst = [
      ['text on the background', T.contrast(t.text, t.bg)], ['text on cards', T.contrast(t.text, t.card)],
      ['muted text', T.contrast(t.mut, t.bg)], ['the accent colour', T.contrast(cur.accent, t.bg)]
    ].sort((x, y) => x[1] - y[1])[0];
    const min = worst[0] === 'the accent colour' ? 3 : 4.5;
    const n = el('div', 'tp-note' + (worst[1] < min ? ' warn' : ''));
    n.textContent = worst[1] < min
      ? 'Hard to read: ' + worst[0] + ' is only ' + worst[1].toFixed(1) + ':1 against its background.'
      : 'Readable: the weakest pair is ' + worst[0] + ' at ' + worst[1].toFixed(1) + ':1.';
    return n;
  }

  function build() {
    const cur = T.current(), custom = T.isCustom();
    panel.textContent = '';

    const head = el('div', 'tp-head'), now = el('div', 'now');
    now.append(el('div', 'lbl', 'Current theme'));
    const nm = el('div', 'nm'); nm.append(document.createTextNode(custom ? 'Custom' : cur.preset.name));
    now.append(nm);
    if (custom) now.append(el('div', 'base', 'Based on ' + cur.preset.name));
    const reset = el('button', 'mini', custom ? 'Reset to ' + cur.preset.name : 'Original colours');
    reset.type = 'button'; reset.disabled = !custom; reset.onclick = () => { T.reset(); refresh(); };
    head.append(now, reset);

    const tools = el('div', 'tp-tools');
    const search = el('input', 'tp-search'); search.type = 'search'; search.placeholder = 'Search themes…';
    search.setAttribute('aria-label', 'Search themes'); search.value = query;
    search.oninput = () => { query = search.value; list(); };
    const chips = el('div', 'tp-chips');
    for (const [id, name] of [['all', 'All']].concat(T.groups)) {
      const c = el('button', null, name); c.type = 'button'; c.setAttribute('aria-pressed', String(group === id));
      c.onclick = () => { group = id; for (const x of chips.children) x.setAttribute('aria-pressed', String(x === c)); list(); };
      chips.append(c);
    }
    tools.append(search, chips);

    const body = el('div', 'tp-body'); body.id = 'tpBody';

    const det = el('details', 'tp-custom'); det.open = detailsOpen;
    det.ontoggle = () => { detailsOpen = det.open; };
    det.append(el('summary', null, 'Customise colours'));
    const rows = el('div', 'tp-rows');
    const add = (key, name, value, base) => {
      const r = el('div', 'tp-row' + (value.toLowerCase() !== base.toLowerCase() ? ' changed' : ''));
      const id = 'tpc-' + key, l = el('label', null, name); l.htmlFor = id;
      const i = el('input'); i.type = 'color'; i.id = id; i.value = value;
      let raf = 0;
      i.oninput = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { T.setColour(key, i.value); status(); }); };
      i.onchange = () => { T.setColour(key, i.value); refresh(); };
      r.append(l, i); rows.append(r);
    };
    for (const k of T.KEYS) add(k, T.LABELS[k], cur.tokens[k], cur.preset.t[k]);
    add('accent', 'Accent', cur.accent, cur.preset.acc);
    rows.append(contrastNote(cur));
    det.append(rows);

    panel.append(head, tools, body, det);
    list();
  }

  /** Just the grid of presets (re-run as the search or the group changes). */
  function list() {
    const body = document.getElementById('tpBody'), cur = T.current(), q = query.trim().toLowerCase();
    body.textContent = '';
    let shown = 0;
    for (const [gid, gname] of T.groups) {
      if (group !== 'all' && group !== gid) continue;
      const ps = T.list.filter(p => p.group === gid && (!q || p.name.toLowerCase().includes(q) || p.id.includes(q) || gname.toLowerCase().includes(q)));
      if (!ps.length) continue;
      shown += ps.length;
      body.append(el('div', 'tp-group', gname));
      const g = el('div', 'tp-grid'); ps.forEach(p => g.append(tile(p, cur))); body.append(g);
    }
    if (!shown) body.append(el('div', 'tp-empty', 'No theme matches “' + query + '”.'));
  }

  /** Update the live parts (name, badge, the button label) without rebuilding the open panel. */
  function status() { label.textContent = 'Themes'; btn.title = (T.isCustom() ? 'Custom (based on ' + T.current().preset.name + ')' : T.current().preset.name) + ' · change the look of the whole site'; }
  function refresh() { status(); if (!panel.hidden) build(); }

  function open() { panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); if (bb) bb.setAttribute('aria-expanded', 'true'); build(); const s = panel.querySelector('.tp-search'); if (s) s.focus(); }
  function close(focus) { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (bb) bb.setAttribute('aria-expanded', 'false'); if (focus) (bb && bb.offsetParent ? bb : btn).focus(); }

  const bb = document.getElementById('bbThemes');   // the phone's bottom bar opens the same panel
  if (bb) bb.addEventListener('click', e => { e.stopPropagation(); if (panel.hidden) open(); else close(); });
  btn.addEventListener('click', e => { e.stopPropagation(); if (panel.hidden) open(); else close(); });
  panel.addEventListener('click', e => e.stopPropagation());
  document.addEventListener('click', () => { if (!panel.hidden) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { e.preventDefault(); close(true); } });
  window.addEventListener('blur', () => { if (!panel.hidden && document.activeElement && document.activeElement.tagName === 'IFRAME') close(); }); // a click inside a frame

  // the Habits colour picker (in a frame) can change the accent: keep the panel and the colour boxes in step
  for (const k of ['theme', 'tcustom', 'accent']) window.Store.site.onChange(k, () => { if (!panel.hidden) build(); status(); });
  status();
  window.__themesUi = { open, close, refresh };
})();
